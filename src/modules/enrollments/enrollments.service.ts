import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import {
  EnrollmentCheckResult,
  EnrollmentResult,
  ScheduleConflictDetail,
} from '../../types/academic.types.js';
import { generateSequentialCode, hasTimeOverlap } from '../../utils/schedule.util.js';
import { CreateEnrollmentInput, EnrollmentQueryInput } from './enrollments.schema.js';

const CLASSES_CACHE_NS = 'classes';

export class EnrollmentService {
  static async checkEligibilityAndConflicts(
    studentIdentifier: string,
    classId: string
  ): Promise<{
    found: boolean;
    missing?: 'student' | 'class';
    result?: EnrollmentCheckResult;
  }> {
    const [student, targetClass] = await Promise.all([
      prisma.student.findFirst({
        where: {
          OR: [{ studentId: studentIdentifier }, { studentCode: studentIdentifier }],
        },
      }),
      prisma.classSchedule.findUnique({
        where: { classId },
        include: {
          program: true,
          teacher: true,
          period: true,
          _count: {
            select: { enrollments: true },
          },
        },
      }),
    ]);

    if (!student) {
      return { found: false, missing: 'student' };
    }
    if (!targetClass) {
      return { found: false, missing: 'class' };
    }

    const conflicts: ScheduleConflictDetail[] = [];
    const warnings: string[] = [];

    const enrolledCount = targetClass._count.enrollments;
    const remainingQuota = Math.max(0, targetClass.quotaMax - enrolledCount);

    // Guard 1: Check class quota
    if (enrolledCount >= targetClass.quotaMax) {
      conflicts.push({
        conflictType: 'quota_full',
        conflictingClassId: targetClass.classId,
        conflictingProgramName: targetClass.program.programName,
        conflictingTime: `${targetClass.startTime}-${targetClass.endTime}`,
        message: `Kuota kelas ${targetClass.program.programName} (${targetClass.groupName}) sudah penuh (${enrolledCount}/${targetClass.quotaMax})`,
      });
    }

    // Fetch existing enrollments for this student in the target period
    const existingEnrollments = await prisma.enrollment.findMany({
      where: {
        studentId: student.studentId,
        classSchedule: {
          periodId: targetClass.periodId,
        },
        registration: {
          status: { not: 'batal' },
        },
      },
      include: {
        classSchedule: {
          include: {
            program: { select: { programName: true } },
          },
        },
      },
    });

    for (const existing of existingEnrollments) {
      // Guard 2: Prevent duplicate enrollment in the exact same class
      if (existing.classId === targetClass.classId) {
        conflicts.push({
          conflictType: 'duplicate_enrollment',
          conflictingClassId: existing.classId,
          conflictingProgramName: existing.classSchedule.program.programName,
          conflictingTime: `${existing.classSchedule.startTime}-${existing.classSchedule.endTime}`,
          message: `Siswa sudah terdaftar di kelas ${existing.classSchedule.program.programName} (${existing.classSchedule.groupName})`,
        });
        continue;
      }

      // Guard 3: Detect student time-slot overlap within the same period
      if (
        hasTimeOverlap(
          targetClass.startTime,
          targetClass.endTime,
          existing.classSchedule.startTime,
          existing.classSchedule.endTime
        )
      ) {
        conflicts.push({
          conflictType: 'student_schedule',
          conflictingClassId: existing.classId,
          conflictingProgramName: existing.classSchedule.program.programName,
          conflictingTime: `${existing.classSchedule.startTime}-${existing.classSchedule.endTime}`,
          message: `Jadwal bentrok: Siswa sudah mengikuti kelas ${existing.classSchedule.program.programName} (${existing.classSchedule.groupName}) pada jam ${existing.classSchedule.startTime}-${existing.classSchedule.endTime}`,
        });
      }
    }

    // Soft warnings for pre-test & HSK prerequisites
    if (targetClass.program.requiresPretest && !student.hasPretest) {
      warnings.push(
        `Perhatian: Program ${targetClass.program.programName} mensyaratkan pre-test, namun siswa belum memiliki catatan pre-test.`
      );
    }

    if (targetClass.program.requiredHskCert && !student.highestHskCert) {
      warnings.push(
        `Perhatian: Program ${targetClass.program.programName} memiliki syarat sertifikat ${targetClass.program.requiredHskCert}.`
      );
    }

    return {
      found: true,
      result: {
        eligible: conflicts.length === 0,
        studentId: student.studentId,
        classId: targetClass.classId,
        quotaMax: targetClass.quotaMax,
        enrolledCount,
        remainingQuota,
        conflicts,
        warnings,
      },
    };
  }

  static async createEnrollment(
    input: CreateEnrollmentInput,
    adminUserId: string
  ): Promise<{
    enrolled: boolean;
    errorType?: 'not_found' | 'conflict' | 'bad_request';
    message?: string;
    conflicts?: ScheduleConflictDetail[];
    data?: EnrollmentResult;
  }> {
    const check = await this.checkEligibilityAndConflicts(input.studentId, input.classId);

    if (!check.found || !check.result) {
      const missingMsg =
        check.missing === 'student' ? 'Data siswa tidak ditemukan' : 'Jadwal kelas tidak ditemukan';
      return { enrolled: false, errorType: 'not_found', message: missingMsg };
    }

    if (!check.result.eligible) {
      return {
        enrolled: false,
        errorType: 'conflict',
        message: check.result.conflicts[0].message,
        conflicts: check.result.conflicts,
      };
    }

    const resolvedStudentId = check.result.studentId;
    const warnings = check.result.warnings;

    const targetClass = await prisma.classSchedule.findUnique({
      where: { classId: input.classId },
      include: { program: true, teacher: true, period: true },
    });

    if (!targetClass) {
      return { enrolled: false, errorType: 'not_found', message: 'Jadwal kelas tidak ditemukan' };
    }

    const enrollment = await prisma.$transaction(async (tx) => {
      // Re-verify quota inside transaction to protect against concurrent enrollments
      const currentCount = await tx.enrollment.count({
        where: { classId: targetClass.classId },
      });
      if (currentCount >= targetClass.quotaMax) {
        throw new Error('QUOTA_FULL_CONCURRENT');
      }

      let registrationId = input.registrationId;
      let itemId = input.itemId;

      if (registrationId && itemId) {
        const existingItem = await tx.registrationItem.findFirst({
          where: {
            itemId,
            registrationId,
            registration: { studentId: resolvedStudentId },
          },
        });
        if (!existingItem) {
          throw new Error('INVALID_REGISTRATION_ITEM');
        }
      } else {
        const [existingRegs, existingItems, studentRecord] = await Promise.all([
          tx.registration.findMany({ select: { registrationId: true } }),
          tx.registrationItem.findMany({ select: { itemId: true } }),
          tx.student.findUnique({
            where: { studentId: resolvedStudentId },
            select: { status: true, hasPretest: true },
          }),
        ]);

        registrationId = generateSequentialCode(
          existingRegs.map((r) => r.registrationId),
          'G',
          4
        );
        itemId = generateSequentialCode(
          existingItems.map((i) => i.itemId),
          'IT',
          4
        );

        await tx.registration.create({
          data: {
            registrationId,
            studentId: resolvedStudentId,
            periodId: targetClass.periodId,
            studentType: 'baru',
            learningMode: input.learningMode,
            needsDorm: input.needsDorm,
            status: 'terdaftar',
            pretestStatus: studentRecord?.hasPretest
              ? 'sudah'
              : targetClass.program.requiresPretest
                ? 'belum'
                : 'tidak_perlu',
            totalPriceIdr: targetClass.program.priceIdr,
          },
        });

        await tx.registrationItem.create({
          data: {
            itemId,
            registrationId,
            programId: targetClass.programId,
            requestedProgramId: targetClass.programId,
            priceIdr: targetClass.program.priceIdr,
          },
        });

        if (studentRecord?.status === 'calon') {
          const histories = await tx.statusHistory.findMany({ select: { historyId: true } });
          const historyId = generateSequentialCode(
            histories.map((h) => h.historyId),
            'H',
            5
          );

          await tx.student.update({
            where: { studentId: resolvedStudentId },
            data: { status: 'terdaftar' },
          });

          await tx.statusHistory.create({
            data: {
              historyId,
              registrationId,
              studentId: resolvedStudentId,
              oldStatus: 'calon',
              newStatus: 'terdaftar',
              changedById: adminUserId,
            },
          });
        }
      }

      const existingEnrollments = await tx.enrollment.findMany({ select: { enrollmentId: true } });
      const enrollmentId = generateSequentialCode(
        existingEnrollments.map((e) => e.enrollmentId),
        'E',
        5
      );

      return tx.enrollment.create({
        data: {
          enrollmentId,
          registrationId,
          itemId,
          studentId: resolvedStudentId,
          classId: targetClass.classId,
          conflictChecked: true,
          quotaVerified: true,
        },
        include: {
          classSchedule: {
            select: {
              classId: true,
              groupName: true,
              room: true,
              startTime: true,
              endTime: true,
              program: {
                select: { programName: true, levelCode: true },
              },
              teacher: {
                select: { name: true },
              },
              period: {
                select: { month: true },
              },
            },
          },
        },
      });
    });

    await CacheService.bumpVersion(CLASSES_CACHE_NS);

    return {
      enrolled: true,
      data: {
        enrollmentId: enrollment.enrollmentId,
        registrationId: enrollment.registrationId,
        itemId: enrollment.itemId,
        studentId: enrollment.studentId,
        classId: enrollment.classId,
        conflictChecked: enrollment.conflictChecked,
        quotaVerified: enrollment.quotaVerified,
        enrolledAt: enrollment.enrolledAt,
        warnings,
        classSchedule: enrollment.classSchedule,
      },
    };
  }

  static async getAllEnrollments(query: EnrollmentQueryInput) {
    const where: Prisma.EnrollmentWhereInput = {};

    if (query.studentId) {
      where.studentId = query.studentId;
    }
    if (query.classId) {
      where.classId = query.classId;
    }
    if (query.periodId) {
      where.classSchedule = { periodId: query.periodId };
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const [enrollments, totalItems] = await Promise.all([
      prisma.enrollment.findMany({
        where,
        include: {
          student: {
            select: {
              studentId: true,
              studentCode: true,
              fullName: true,
              status: true,
            },
          },
          classSchedule: {
            select: {
              classId: true,
              groupName: true,
              room: true,
              startTime: true,
              endTime: true,
              program: {
                select: { programId: true, programName: true, levelCode: true },
              },
              teacher: {
                select: { teacherId: true, name: true },
              },
              period: {
                select: { periodId: true, month: true },
              },
            },
          },
        },
        orderBy: { enrolledAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.enrollment.count({ where }),
    ]);

    return {
      enrollments,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  static async deleteEnrollment(enrollmentId: string): Promise<boolean> {
    const existing = await prisma.enrollment.findUnique({
      where: { enrollmentId },
    });

    if (!existing) {
      return false;
    }

    await prisma.enrollment.delete({
      where: { enrollmentId },
    });

    await CacheService.bumpVersion(CLASSES_CACHE_NS);

    return true;
  }
}
