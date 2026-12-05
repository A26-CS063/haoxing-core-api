import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import {
  ClassScheduleDetail,
  ClassScheduleSummary,
  ScheduleConflictDetail,
} from '../../types/academic.types.js';

const CLASSES_CACHE_NS = 'classes';
const CLASSES_CACHE_TTL_SECONDS = 60;
import {
  generateSequentialCode,
  hasTimeOverlap,
  isValidTimeRange,
} from '../../utils/schedule.util.js';
import { ClassQueryInput, CreateClassInput, UpdateClassInput } from './classes.schema.js';

interface ClassRowWithRelations {
  classId: string;
  periodId: string;
  programId: string;
  groupName: string;
  teacherId: string;
  room: string;
  startTime: string;
  endTime: string;
  quotaMax: number;
  program: {
    programId: string;
    programName: string;
    programType: string;
    levelCode: string;
    priceIdr: Prisma.Decimal;
    availableModes: string;
    requiresPretest: boolean;
  };
  teacher: {
    teacherId: string;
    name: string;
    specialization: string;
  };
  period: {
    periodId: string;
    month: string;
    startDate: Date;
    endDate: Date;
  };
  _count: {
    enrollments: number;
  };
}

function mapClassSummary(row: ClassRowWithRelations): ClassScheduleSummary {
  const enrolledCount = row._count.enrollments;
  const remainingQuota = Math.max(0, row.quotaMax - enrolledCount);

  return {
    classId: row.classId,
    periodId: row.periodId,
    programId: row.programId,
    groupName: row.groupName,
    teacherId: row.teacherId,
    room: row.room,
    startTime: row.startTime,
    endTime: row.endTime,
    quotaMax: row.quotaMax,
    enrolledCount,
    remainingQuota,
    isFull: enrolledCount >= row.quotaMax,
    program: {
      ...row.program,
      priceIdr: row.program.priceIdr.toString(),
    },
    teacher: row.teacher,
    period: row.period,
  };
}

const classInclude = {
  program: {
    select: {
      programId: true,
      programName: true,
      programType: true,
      levelCode: true,
      priceIdr: true,
      availableModes: true,
      requiresPretest: true,
    },
  },
  teacher: {
    select: {
      teacherId: true,
      name: true,
      specialization: true,
    },
  },
  period: {
    select: {
      periodId: true,
      month: true,
      startDate: true,
      endDate: true,
    },
  },
  _count: {
    select: {
      enrollments: true,
    },
  },
} as const;

export class ClassService {
  static async detectTeacherAndRoomConflicts(params: {
    periodId: string;
    teacherId: string;
    room: string;
    startTime: string;
    endTime: string;
    excludeClassId?: string;
  }): Promise<ScheduleConflictDetail[]> {
    const existingClasses = await prisma.classSchedule.findMany({
      where: {
        periodId: params.periodId,
        ...(params.excludeClassId ? { classId: { not: params.excludeClassId } } : {}),
      },
      include: {
        program: { select: { programName: true } },
        teacher: { select: { name: true } },
      },
    });

    const conflicts: ScheduleConflictDetail[] = [];

    for (const existing of existingClasses) {
      if (!hasTimeOverlap(params.startTime, params.endTime, existing.startTime, existing.endTime)) {
        continue;
      }

      if (existing.teacherId === params.teacherId) {
        conflicts.push({
          conflictType: 'teacher_schedule',
          conflictingClassId: existing.classId,
          conflictingProgramName: existing.program.programName,
          conflictingTime: `${existing.startTime}-${existing.endTime}`,
          message: `Jadwal pengajar ${existing.teacher.name} bentrok dengan kelas ${existing.program.programName} (${existing.groupName}) pada jam ${existing.startTime}-${existing.endTime}`,
        });
      }

      if (existing.room.trim().toLowerCase() === params.room.trim().toLowerCase()) {
        conflicts.push({
          conflictType: 'room_schedule',
          conflictingClassId: existing.classId,
          conflictingProgramName: existing.program.programName,
          conflictingTime: `${existing.startTime}-${existing.endTime}`,
          message: `Ruang ${existing.room} sudah digunakan oleh kelas ${existing.program.programName} (${existing.groupName}) pada jam ${existing.startTime}-${existing.endTime}`,
        });
      }
    }

    return conflicts;
  }

  static async getAllClasses(
    query: ClassQueryInput,
    publicOnly = false
  ): Promise<{
    classes: ClassScheduleSummary[];
    pagination: { page: number; limit: number; totalItems: number; totalPages: number };
  }> {
    const where: Prisma.ClassScheduleWhereInput = {};

    if (query.periodId) {
      where.periodId = query.periodId;
    }

    if (query.programId) {
      where.programId = query.programId;
    }

    if (query.teacherId) {
      where.teacherId = query.teacherId;
    }

    if (publicOnly) {
      where.program = { isActive: true };
    }

    if (query.search) {
      where.OR = [
        { classId: { contains: query.search, mode: 'insensitive' } },
        { room: { contains: query.search, mode: 'insensitive' } },
        { groupName: { contains: query.search, mode: 'insensitive' } },
        { program: { programName: { contains: query.search, mode: 'insensitive' } } },
        { teacher: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;

    const cacheable = !query.search;
    let cacheKey: string | null = null;
    if (cacheable) {
      const version = await CacheService.getVersion(CLASSES_CACHE_NS);
      cacheKey = `classes:v${version}:pub=${publicOnly}:per=${query.periodId ?? ''}:prog=${query.programId ?? ''}:teach=${query.teacherId ?? ''}:p=${page}:l=${limit}`;
      const cached = await CacheService.get<{
        classes: ClassScheduleSummary[];
        pagination: { page: number; limit: number; totalItems: number; totalPages: number };
      }>(cacheKey);
      if (cached !== null) {
        return cached;
      }
    }

    const [rows, totalItems] = await Promise.all([
      prisma.classSchedule.findMany({
        where,
        include: classInclude,
        orderBy: [{ periodId: 'desc' }, { classId: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.classSchedule.count({ where }),
    ]);

    const result = {
      classes: rows.map(mapClassSummary),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };

    if (cacheKey) {
      await CacheService.set(cacheKey, result, CLASSES_CACHE_TTL_SECONDS);
    }

    return result;
  }

  static async getClassById(classId: string): Promise<ClassScheduleDetail | null> {
    const row = await prisma.classSchedule.findUnique({
      where: { classId },
      include: {
        ...classInclude,
        enrollments: {
          include: {
            student: {
              select: {
                studentId: true,
                studentCode: true,
                fullName: true,
                status: true,
              },
            },
          },
          orderBy: { enrolledAt: 'desc' },
        },
      },
    });

    if (!row) {
      return null;
    }

    return {
      ...mapClassSummary(row),
      enrollments: row.enrollments.map((enrollment) => ({
        enrollmentId: enrollment.enrollmentId,
        studentId: enrollment.student.studentId,
        studentCode: enrollment.student.studentCode,
        fullName: enrollment.student.fullName,
        status: enrollment.student.status,
        enrolledAt: enrollment.enrolledAt,
      })),
    };
  }

  static async createClass(input: CreateClassInput): Promise<{
    created: boolean;
    errorType?: 'not_found' | 'conflict';
    message?: string;
    conflicts?: ScheduleConflictDetail[];
    data?: ClassScheduleSummary;
  }> {
    const [period, program, teacher] = await Promise.all([
      prisma.period.findUnique({ where: { periodId: input.periodId } }),
      prisma.program.findUnique({ where: { programId: input.programId } }),
      prisma.teacher.findUnique({ where: { teacherId: input.teacherId } }),
    ]);

    if (!period) {
      return { created: false, errorType: 'not_found', message: 'Periode kelas tidak ditemukan' };
    }
    if (!program) {
      return { created: false, errorType: 'not_found', message: 'Program kelas tidak ditemukan' };
    }
    if (!teacher) {
      return { created: false, errorType: 'not_found', message: 'Data pengajar tidak ditemukan' };
    }

    const conflicts = await this.detectTeacherAndRoomConflicts({
      periodId: input.periodId,
      teacherId: input.teacherId,
      room: input.room,
      startTime: input.startTime,
      endTime: input.endTime,
    });

    if (conflicts.length > 0) {
      return {
        created: false,
        errorType: 'conflict',
        message: conflicts[0].message,
        conflicts,
      };
    }

    const existingIds = await prisma.classSchedule.findMany({ select: { classId: true } });
    const classId = generateSequentialCode(
      existingIds.map((item) => item.classId),
      'C',
      4
    );

    const created = await prisma.classSchedule.create({
      data: {
        classId,
        periodId: input.periodId,
        programId: input.programId,
        groupName: input.groupName,
        teacherId: input.teacherId,
        room: input.room,
        startTime: input.startTime,
        endTime: input.endTime,
        quotaMax: input.quotaMax ?? program.defaultQuota,
      },
      include: classInclude,
    });

    await CacheService.bumpVersion(CLASSES_CACHE_NS);

    return { created: true, data: mapClassSummary(created) };
  }

  static async updateClass(
    classId: string,
    input: UpdateClassInput
  ): Promise<{
    updated: boolean;
    errorType?: 'not_found' | 'invalid_time' | 'conflict';
    message?: string;
    conflicts?: ScheduleConflictDetail[];
    data?: ClassScheduleSummary;
  }> {
    const existing = await prisma.classSchedule.findUnique({
      where: { classId },
    });

    if (!existing) {
      return { updated: false, errorType: 'not_found', message: 'Jadwal kelas tidak ditemukan' };
    }

    const nextStartTime = input.startTime ?? existing.startTime;
    const nextEndTime = input.endTime ?? existing.endTime;

    if (!isValidTimeRange(nextStartTime, nextEndTime)) {
      return {
        updated: false,
        errorType: 'invalid_time',
        message: 'Jam selesai harus lebih akhir daripada jam mulai',
      };
    }

    const nextTeacherId = input.teacherId ?? existing.teacherId;
    if (input.teacherId) {
      const teacherExists = await prisma.teacher.findUnique({
        where: { teacherId: input.teacherId },
      });
      if (!teacherExists) {
        return { updated: false, errorType: 'not_found', message: 'Data pengajar tidak ditemukan' };
      }
    }

    const nextRoom = input.room ?? existing.room;

    const conflicts = await this.detectTeacherAndRoomConflicts({
      periodId: existing.periodId,
      teacherId: nextTeacherId,
      room: nextRoom,
      startTime: nextStartTime,
      endTime: nextEndTime,
      excludeClassId: classId,
    });

    if (conflicts.length > 0) {
      return {
        updated: false,
        errorType: 'conflict',
        message: conflicts[0].message,
        conflicts,
      };
    }

    const updated = await prisma.classSchedule.update({
      where: { classId },
      data: {
        groupName: input.groupName,
        teacherId: input.teacherId,
        room: input.room,
        startTime: input.startTime,
        endTime: input.endTime,
        quotaMax: input.quotaMax,
      },
      include: classInclude,
    });

    await CacheService.bumpVersion(CLASSES_CACHE_NS);

    return { updated: true, data: mapClassSummary(updated) };
  }

  static async deleteClass(
    classId: string
  ): Promise<{ deleted: boolean; reason?: 'not_found' | 'in_use' }> {
    const existing = await prisma.classSchedule.findUnique({
      where: { classId },
      include: {
        _count: {
          select: { enrollments: true },
        },
      },
    });

    if (!existing) {
      return { deleted: false, reason: 'not_found' };
    }

    if (existing._count.enrollments > 0) {
      return { deleted: false, reason: 'in_use' };
    }

    await prisma.classSchedule.delete({ where: { classId } });
    await CacheService.bumpVersion(CLASSES_CACHE_NS);
    return { deleted: true };
  }
}
