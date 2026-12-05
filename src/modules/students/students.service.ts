import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import {
  StudentDetailResponse,
  StudentListResult,
  StudentResponse,
  StudentStatusSummary,
} from '../../types/student.types.js';
import { CreateStudentInput, StudentQueryInput, UpdateStudentInput } from './students.schema.js';

const DEFAULT_PENDING_PRETEST_LABEL = 'Belum ditentukan (Wajib Pre-Test)';
const STUDENT_ID_PREFIX = 'HX-';
const STUDENT_ID_BASE_NUMBER = 26100;
const STUDENT_CODE_PREFIX = 'HX-2026-';

export class StudentService {
  static async generateNextStudentIdentifiers(
    db: Prisma.TransactionClient | typeof prisma = prisma
  ): Promise<{
    studentId: string;
    studentCode: string;
  }> {
    const [existingIds, existingCodes] = await Promise.all([
      db.student.findMany({
        where: {
          studentId: {
            startsWith: STUDENT_ID_PREFIX,
          },
        },
        select: {
          studentId: true,
        },
      }),
      db.student.findMany({
        where: {
          studentCode: {
            startsWith: STUDENT_CODE_PREFIX,
          },
        },
        select: {
          studentCode: true,
        },
      }),
    ]);

    let maxIdNumber = STUDENT_ID_BASE_NUMBER;
    for (const student of existingIds) {
      const numericPart = Number.parseInt(student.studentId.replace(STUDENT_ID_PREFIX, ''), 10);
      if (!Number.isNaN(numericPart) && numericPart > maxIdNumber) {
        maxIdNumber = numericPart;
      }
    }

    let maxCodeNumber = 0;
    for (const student of existingCodes) {
      if (!student.studentCode) {
        continue;
      }
      const numericPart = Number.parseInt(student.studentCode.replace(STUDENT_CODE_PREFIX, ''), 10);
      if (!Number.isNaN(numericPart) && numericPart > maxCodeNumber) {
        maxCodeNumber = numericPart;
      }
    }

    const nextCodeSuffix = String(maxCodeNumber + 1).padStart(4, '0');

    return {
      studentId: `${STUDENT_ID_PREFIX}${maxIdNumber + 1}`,
      studentCode: `${STUDENT_CODE_PREFIX}${nextCodeSuffix}`,
    };
  }

  static async getAllStudents(query: StudentQueryInput): Promise<StudentListResult> {
    const where: Prisma.StudentWhereInput = {};

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { studentCode: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
        { city: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.hasPretest !== undefined) {
      where.hasPretest = query.hasPretest === 'true';
    }

    if (query.isArchived !== undefined) {
      where.isArchived = query.isArchived === 'true';
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const [students, totalItems, groupedCounts] = await Promise.all([
      prisma.student.findMany({
        where,
        orderBy: [{ registeredAt: 'desc' }, { studentId: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.student.count({ where }),
      prisma.student.groupBy({
        by: ['status'],
        _count: {
          status: true,
        },
      }),
    ]);

    const summary: StudentStatusSummary = {
      total: 0,
      calon: 0,
      terdaftar: 0,
      aktif: 0,
      selesai: 0,
      batal: 0,
    };

    for (const group of groupedCounts) {
      const count = group._count.status;
      summary[group.status] = count;
      summary.total += count;
    }

    return {
      students,
      summary,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  static async getStudentById(identifier: string): Promise<StudentDetailResponse | null> {
    const student = await prisma.student.findFirst({
      where: {
        OR: [{ studentId: identifier }, { studentCode: identifier }],
      },
      include: {
        assessments: {
          orderBy: {
            assessmentDate: 'desc',
          },
        },
        enrollments: {
          include: {
            classSchedule: {
              select: {
                groupName: true,
                room: true,
                startTime: true,
                endTime: true,
                program: {
                  select: {
                    programId: true,
                    programName: true,
                    levelCode: true,
                  },
                },
                teacher: {
                  select: {
                    name: true,
                  },
                },
                period: {
                  select: {
                    month: true,
                  },
                },
              },
            },
          },
          orderBy: {
            enrolledAt: 'desc',
          },
        },
      },
    });

    if (!student) {
      return null;
    }

    return {
      studentId: student.studentId,
      studentCode: student.studentCode,
      fullName: student.fullName,
      phone: student.phone,
      city: student.city,
      age: student.age,
      highestHskCert: student.highestHskCert,
      status: student.status,
      hasPretest: student.hasPretest,
      recommendedHsk: student.recommendedHsk,
      isArchived: student.isArchived,
      notes: student.notes,
      registeredAt: student.registeredAt,
      managedById: student.managedById,
      assessments: student.assessments.map((assessment) => ({
        assessmentId: assessment.assessmentId,
        assessmentType: assessment.assessmentType,
        requestedLevel: assessment.requestedLevel,
        assessmentDate: assessment.assessmentDate,
        pronunciationScore: assessment.pronunciationScore,
        fluencyScore: assessment.fluencyScore,
        grammarScore: assessment.grammarScore,
        vocabScore: assessment.vocabScore,
        toneScore: assessment.toneScore,
        communicationScore: assessment.communicationScore,
        totalScore: assessment.totalScore,
        modelSuggestedLevel: assessment.modelSuggestedLevel,
        confidenceScore: assessment.confidenceScore,
        finalLaoshiLevel: assessment.finalLaoshiLevel,
        laoshiNotes: assessment.laoshiNotes,
        isValidated: assessment.isValidated,
      })),
      enrolledClasses: student.enrollments.map((enrollment) => ({
        enrollmentId: enrollment.enrollmentId,
        registrationId: enrollment.registrationId,
        classId: enrollment.classId,
        conflictChecked: enrollment.conflictChecked,
        quotaVerified: enrollment.quotaVerified,
        enrolledAt: enrollment.enrolledAt,
        classSchedule: enrollment.classSchedule,
      })),
    };
  }

  static async createStudent(
    input: CreateStudentInput,
    adminUserId: string
  ): Promise<StudentResponse> {
    const { studentId, studentCode } = await this.generateNextStudentIdentifiers();

    const recommendedHsk =
      input.recommendedHsk !== undefined
        ? input.recommendedHsk
        : input.hasPretest
          ? null
          : DEFAULT_PENDING_PRETEST_LABEL;

    return prisma.student.create({
      data: {
        studentId,
        studentCode,
        fullName: input.fullName,
        phone: input.phone,
        city: input.city ?? null,
        age: input.age ?? null,
        highestHskCert: input.highestHskCert ?? null,
        status: input.status,
        hasPretest: input.hasPretest,
        recommendedHsk,
        notes: input.notes ?? null,
        managedById: adminUserId,
      },
    });
  }

  static async updateStudent(
    studentId: string,
    input: UpdateStudentInput
  ): Promise<StudentResponse | null> {
    const existingStudent = await prisma.student.findUnique({
      where: { studentId },
    });

    if (!existingStudent) {
      return null;
    }

    const updateData: Prisma.StudentUpdateInput = {};

    if (input.fullName !== undefined) {
      updateData.fullName = input.fullName;
    }
    if (input.phone !== undefined) {
      updateData.phone = input.phone;
    }
    if (input.city !== undefined) {
      updateData.city = input.city;
    }
    if (input.age !== undefined) {
      updateData.age = input.age;
    }
    if (input.highestHskCert !== undefined) {
      updateData.highestHskCert = input.highestHskCert;
    }
    if (input.status !== undefined) {
      updateData.status = input.status;
    }
    if (input.hasPretest !== undefined) {
      updateData.hasPretest = input.hasPretest;
      if (input.hasPretest === false && input.recommendedHsk === undefined) {
        updateData.recommendedHsk = DEFAULT_PENDING_PRETEST_LABEL;
      }
    }
    if (input.recommendedHsk !== undefined) {
      updateData.recommendedHsk = input.recommendedHsk;
    }
    if (input.isArchived !== undefined) {
      updateData.isArchived = input.isArchived;
    }
    if (input.notes !== undefined) {
      updateData.notes = input.notes;
    }

    return prisma.student.update({
      where: { studentId },
      data: updateData,
    });
  }

  static async deleteStudent(studentId: string): Promise<StudentResponse | null> {
    const existingStudent = await prisma.student.findUnique({
      where: { studentId },
    });

    if (!existingStudent) {
      return null;
    }

    return prisma.student.delete({
      where: { studentId },
    });
  }
}
