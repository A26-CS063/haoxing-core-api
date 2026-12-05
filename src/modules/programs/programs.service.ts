import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import { PeriodResponse, ProgramResponse, TeacherResponse } from '../../types/academic.types.js';
import { generateSequentialCode } from '../../utils/schedule.util.js';
import {
  CreatePeriodInput,
  CreateProgramInput,
  CreateTeacherInput,
  ProgramQueryInput,
  UpdatePeriodInput,
  UpdateProgramInput,
  UpdateTeacherInput,
} from './programs.schema.js';

const PROGRAMS_CACHE_NS = 'programs';
const CLASSES_CACHE_NS = 'classes';
const PROGRAMS_CACHE_TTL_SECONDS = 120;
const REFERENCE_CACHE_TTL_SECONDS = 300;
const TEACHERS_CACHE_KEY = 'programs:teachers:all';
const PERIODS_CACHE_KEY = 'programs:periods:all';

function mapProgram(row: {
  programId: string;
  programName: string;
  programType: string;
  levelCode: string;
  availableModes: string;
  priceIdr: Prisma.Decimal;
  defaultQuota: number;
  sessionCount: number;
  requiresPretest: boolean;
  requiredHskCert: string | null;
  packageComponents: string | null;
  isActive: boolean;
}): ProgramResponse {
  return {
    programId: row.programId,
    programName: row.programName,
    programType: row.programType,
    levelCode: row.levelCode,
    availableModes: row.availableModes,
    priceIdr: row.priceIdr.toString(),
    defaultQuota: row.defaultQuota,
    sessionCount: row.sessionCount,
    requiresPretest: row.requiresPretest,
    requiredHskCert: row.requiredHskCert,
    packageComponents: row.packageComponents,
    isActive: row.isActive,
  };
}

export class ProgramService {
  static async getAllPrograms(
    query: ProgramQueryInput,
    publicOnly = false
  ): Promise<ProgramResponse[]> {
    const where: Prisma.ProgramWhereInput = {};

    if (query.search) {
      where.OR = [
        { programName: { contains: query.search, mode: 'insensitive' } },
        { levelCode: { contains: query.search, mode: 'insensitive' } },
        { programId: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.programType) {
      where.programType = query.programType;
    }

    if (publicOnly) {
      where.isActive = true;
    } else if (query.isActive !== undefined) {
      where.isActive = query.isActive === 'true';
    }

    if (query.requiresPretest !== undefined) {
      where.requiresPretest = query.requiresPretest === 'true';
    }

    const cacheable = !query.search;
    let cacheKey: string | null = null;
    if (cacheable) {
      const version = await CacheService.getVersion(PROGRAMS_CACHE_NS);
      cacheKey = `programs:v${version}:pub=${publicOnly}:type=${query.programType ?? ''}:active=${query.isActive ?? ''}:pre=${query.requiresPretest ?? ''}`;
      const cached = await CacheService.get<ProgramResponse[]>(cacheKey);
      if (cached !== null) {
        return cached;
      }
    }

    const rows = await prisma.program.findMany({
      where,
      orderBy: { programId: 'asc' },
    });

    const programs = rows.map(mapProgram);
    if (cacheKey) {
      await CacheService.set(cacheKey, programs, PROGRAMS_CACHE_TTL_SECONDS);
    }

    return programs;
  }

  static async getProgramById(programId: string): Promise<ProgramResponse | null> {
    const row = await prisma.program.findUnique({
      where: { programId },
    });

    return row ? mapProgram(row) : null;
  }

  static async createProgram(input: CreateProgramInput): Promise<ProgramResponse> {
    const existing = await prisma.program.findMany({
      select: { programId: true },
    });
    const programId = generateSequentialCode(
      existing.map((item) => item.programId),
      'P',
      2
    );

    const created = await prisma.program.create({
      data: {
        programId,
        programName: input.programName,
        programType: input.programType,
        levelCode: input.levelCode,
        availableModes: input.availableModes,
        priceIdr: input.priceIdr,
        defaultQuota: input.defaultQuota,
        sessionCount: input.sessionCount,
        requiresPretest: input.requiresPretest,
        requiredHskCert: input.requiredHskCert ?? null,
        packageComponents: input.packageComponents ?? null,
        isActive: input.isActive,
      },
    });

    await Promise.all([
      CacheService.bumpVersion(PROGRAMS_CACHE_NS),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return mapProgram(created);
  }

  static async updateProgram(
    programId: string,
    input: UpdateProgramInput
  ): Promise<ProgramResponse | null> {
    const existing = await prisma.program.findUnique({
      where: { programId },
    });

    if (!existing) {
      return null;
    }

    const updateData: Prisma.ProgramUpdateInput = {};
    if (input.programName !== undefined) updateData.programName = input.programName;
    if (input.programType !== undefined) updateData.programType = input.programType;
    if (input.levelCode !== undefined) updateData.levelCode = input.levelCode;
    if (input.availableModes !== undefined) updateData.availableModes = input.availableModes;
    if (input.priceIdr !== undefined) updateData.priceIdr = input.priceIdr;
    if (input.defaultQuota !== undefined) updateData.defaultQuota = input.defaultQuota;
    if (input.sessionCount !== undefined) updateData.sessionCount = input.sessionCount;
    if (input.requiresPretest !== undefined) updateData.requiresPretest = input.requiresPretest;
    if (input.requiredHskCert !== undefined) updateData.requiredHskCert = input.requiredHskCert;
    if (input.packageComponents !== undefined) {
      updateData.packageComponents = input.packageComponents;
    }
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await prisma.program.update({
      where: { programId },
      data: updateData,
    });

    await Promise.all([
      CacheService.bumpVersion(PROGRAMS_CACHE_NS),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return mapProgram(updated);
  }

  static async deleteProgram(
    programId: string
  ): Promise<{ deleted: boolean; reason?: 'not_found' | 'in_use'; data?: ProgramResponse }> {
    const existing = await prisma.program.findUnique({
      where: { programId },
      include: {
        _count: {
          select: {
            classes: true,
            registrationItems: true,
          },
        },
      },
    });

    if (!existing) {
      return { deleted: false, reason: 'not_found' };
    }

    if (existing._count.classes > 0 || existing._count.registrationItems > 0) {
      return { deleted: false, reason: 'in_use' };
    }

    const deleted = await prisma.program.delete({
      where: { programId },
    });

    await Promise.all([
      CacheService.bumpVersion(PROGRAMS_CACHE_NS),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return { deleted: true, data: mapProgram(deleted) };
  }

  static async getAllTeachers(): Promise<TeacherResponse[]> {
    const cached = await CacheService.get<TeacherResponse[]>(TEACHERS_CACHE_KEY);
    if (cached !== null) {
      return cached;
    }

    const teachers = await prisma.teacher.findMany({
      orderBy: { teacherId: 'asc' },
    });
    await CacheService.set(TEACHERS_CACHE_KEY, teachers, REFERENCE_CACHE_TTL_SECONDS);
    return teachers;
  }

  static async getTeacherById(teacherId: string): Promise<TeacherResponse | null> {
    return prisma.teacher.findUnique({
      where: { teacherId },
    });
  }

  static async createTeacher(input: CreateTeacherInput): Promise<TeacherResponse> {
    const existing = await prisma.teacher.findMany({
      select: { teacherId: true },
    });
    const teacherId = generateSequentialCode(
      existing.map((item) => item.teacherId),
      'T',
      2
    );

    const created = await prisma.teacher.create({
      data: {
        teacherId,
        name: input.name,
        specialization: input.specialization,
      },
    });

    await Promise.all([
      CacheService.del(TEACHERS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return created;
  }

  static async updateTeacher(
    teacherId: string,
    input: UpdateTeacherInput
  ): Promise<TeacherResponse | null> {
    const existing = await prisma.teacher.findUnique({
      where: { teacherId },
    });

    if (!existing) {
      return null;
    }

    const updated = await prisma.teacher.update({
      where: { teacherId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.specialization !== undefined ? { specialization: input.specialization } : {}),
      },
    });

    await Promise.all([
      CacheService.del(TEACHERS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return updated;
  }

  static async deleteTeacher(
    teacherId: string
  ): Promise<{ deleted: boolean; reason?: 'not_found' | 'in_use'; data?: TeacherResponse }> {
    const existing = await prisma.teacher.findUnique({
      where: { teacherId },
      include: {
        _count: {
          select: {
            classes: true,
            assessments: true,
          },
        },
      },
    });

    if (!existing) {
      return { deleted: false, reason: 'not_found' };
    }

    if (existing._count.classes > 0 || existing._count.assessments > 0) {
      return { deleted: false, reason: 'in_use' };
    }

    const deleted = await prisma.teacher.delete({
      where: { teacherId },
    });

    await Promise.all([
      CacheService.del(TEACHERS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return { deleted: true, data: deleted };
  }

  static async getAllPeriods(): Promise<PeriodResponse[]> {
    const cached = await CacheService.get<PeriodResponse[]>(PERIODS_CACHE_KEY);
    if (cached !== null) {
      return cached;
    }

    const periods = await prisma.period.findMany({
      orderBy: { startDate: 'asc' },
    });
    await CacheService.set(PERIODS_CACHE_KEY, periods, REFERENCE_CACHE_TTL_SECONDS);
    return periods;
  }

  static async getPeriodById(periodId: string): Promise<PeriodResponse | null> {
    return prisma.period.findUnique({
      where: { periodId },
    });
  }

  static async createPeriod(input: CreatePeriodInput): Promise<{
    created: boolean;
    errorType?: 'conflict';
    message?: string;
    data?: PeriodResponse;
  }> {
    const periodId = input.periodId ?? `PR${input.month.replace('-', '')}`;

    const duplicate = await prisma.period.findFirst({
      where: {
        OR: [{ periodId }, { month: input.month }],
      },
      select: { periodId: true },
    });

    if (duplicate) {
      return {
        created: false,
        errorType: 'conflict',
        message: 'Periode untuk bulan atau ID tersebut sudah terdaftar',
      };
    }

    const created = await prisma.period.create({
      data: {
        periodId,
        month: input.month,
        startDate: new Date(`${input.startDate}T00:00:00.000Z`),
        endDate: new Date(`${input.endDate}T00:00:00.000Z`),
        dpDeadline: new Date(`${input.dpDeadline}T00:00:00.000Z`),
      },
    });

    await Promise.all([
      CacheService.del(PERIODS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return { created: true, data: created };
  }

  static async updatePeriod(
    periodId: string,
    input: UpdatePeriodInput
  ): Promise<{
    updated: boolean;
    errorType?: 'not_found' | 'invalid_dates' | 'conflict';
    message?: string;
    data?: PeriodResponse;
  }> {
    const existing = await prisma.period.findUnique({
      where: { periodId },
    });

    if (!existing) {
      return { updated: false, errorType: 'not_found', message: 'Periode tidak ditemukan' };
    }

    if (input.month !== undefined && input.month !== existing.month) {
      const duplicateMonth = await prisma.period.findFirst({
        where: { month: input.month, periodId: { not: periodId } },
        select: { periodId: true },
      });
      if (duplicateMonth) {
        return {
          updated: false,
          errorType: 'conflict',
          message: 'Periode untuk bulan tersebut sudah terdaftar',
        };
      }
    }

    const nextStartStr = input.startDate ?? existing.startDate.toISOString().slice(0, 10);
    const nextEndStr = input.endDate ?? existing.endDate.toISOString().slice(0, 10);
    const nextDpStr = input.dpDeadline ?? existing.dpDeadline.toISOString().slice(0, 10);

    if (nextStartStr >= nextEndStr) {
      return {
        updated: false,
        errorType: 'invalid_dates',
        message: 'Tanggal selesai periode harus lebih akhir dari tanggal mulai',
      };
    }

    if (nextDpStr > nextEndStr) {
      return {
        updated: false,
        errorType: 'invalid_dates',
        message: 'Batas DP tidak boleh melewati tanggal selesai periode',
      };
    }

    const updated = await prisma.period.update({
      where: { periodId },
      data: {
        ...(input.month !== undefined ? { month: input.month } : {}),
        ...(input.startDate !== undefined
          ? { startDate: new Date(`${input.startDate}T00:00:00.000Z`) }
          : {}),
        ...(input.endDate !== undefined
          ? { endDate: new Date(`${input.endDate}T00:00:00.000Z`) }
          : {}),
        ...(input.dpDeadline !== undefined
          ? { dpDeadline: new Date(`${input.dpDeadline}T00:00:00.000Z`) }
          : {}),
      },
    });

    await Promise.all([
      CacheService.del(PERIODS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return { updated: true, data: updated };
  }

  static async deletePeriod(
    periodId: string
  ): Promise<{ deleted: boolean; reason?: 'not_found' | 'in_use'; data?: PeriodResponse }> {
    const existing = await prisma.period.findUnique({
      where: { periodId },
      include: {
        _count: {
          select: {
            classes: true,
            registrations: true,
          },
        },
      },
    });

    if (!existing) {
      return { deleted: false, reason: 'not_found' };
    }

    if (existing._count.classes > 0 || existing._count.registrations > 0) {
      return { deleted: false, reason: 'in_use' };
    }

    const deleted = await prisma.period.delete({
      where: { periodId },
    });

    await Promise.all([
      CacheService.del(PERIODS_CACHE_KEY),
      CacheService.bumpVersion(CLASSES_CACHE_NS),
    ]);

    return { deleted: true, data: deleted };
  }
}
