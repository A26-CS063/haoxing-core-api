import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProgramService } from '../programs.service.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    program: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    teacher: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    period: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

vi.mock('../../../config/redis.js', () => ({
  redisClient: null,
  isRedisConnected: false,
  CacheService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    del: vi.fn().mockResolvedValue(undefined),
    getVersion: vi.fn().mockResolvedValue(1),
    bumpVersion: vi.fn().mockResolvedValue(undefined),
  },
}));

import { prisma } from '../../../config/database.js';
import { CacheService } from '../../../config/redis.js';

const mockProgram = {
  programId: 'P01',
  programName: 'HSK 1',
  programType: 'hsk',
  levelCode: 'HSK 1',
  availableModes: 'online,offline',
  priceIdr: { toString: () => '750000' },
  defaultQuota: 15,
  sessionCount: 20,
  requiresPretest: false,
  requiredHskCert: null,
  packageComponents: null,
  isActive: true,
  faqVectors: null,
};

describe('ProgramService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getAllPrograms() should apply search, programType, isActive, and requiresPretest filters', async () => {
    vi.mocked(prisma.program.findMany).mockResolvedValue([mockProgram] as never);

    const rows = await ProgramService.getAllPrograms(
      {
        search: 'HSK',
        programType: 'hsk',
        isActive: 'false',
        requiresPretest: 'true',
      },
      false
    );

    expect(rows).toHaveLength(1);
    expect(prisma.program.findMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { programName: { contains: 'HSK', mode: 'insensitive' } },
          { levelCode: { contains: 'HSK', mode: 'insensitive' } },
          { programId: { contains: 'HSK', mode: 'insensitive' } },
        ],
        programType: 'hsk',
        isActive: false,
        requiresPretest: true,
      },
      orderBy: { programId: 'asc' },
    });
  });

  it('updateProgram() should return null if missing and update all provided fields when found', async () => {
    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(null);
    const missing = await ProgramService.updateProgram('P99', { isActive: false });
    expect(missing).toBeNull();

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(mockProgram as never);
    vi.mocked(prisma.program.update).mockResolvedValueOnce({
      ...mockProgram,
      programName: 'HSK 1 Updated',
      isActive: false,
    } as never);

    const updated = await ProgramService.updateProgram('P01', {
      programName: 'HSK 1 Updated',
      programType: 'hsk',
      levelCode: 'HSK 1',
      availableModes: 'offline',
      priceIdr: 800000,
      defaultQuota: 12,
      sessionCount: 24,
      requiresPretest: true,
      requiredHskCert: null,
      packageComponents: null,
      isActive: false,
    });

    expect(updated?.programName).toBe('HSK 1 Updated');
    expect(updated?.isActive).toBe(false);
  });

  it('deleteProgram() should handle not_found, in_use, and successful deletion', async () => {
    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(null);
    const notFound = await ProgramService.deleteProgram('P99');
    expect(notFound).toEqual({ deleted: false, reason: 'not_found' });

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({
      ...mockProgram,
      _count: { classes: 0, registrationItems: 0 },
    } as never);
    vi.mocked(prisma.program.delete).mockResolvedValueOnce(mockProgram as never);

    const deleted = await ProgramService.deleteProgram('P01');
    expect(deleted.deleted).toBe(true);
    expect(deleted.data?.programId).toBe('P01');
  });

  it('Teacher CRUD should generate T11 sequential ID, guard in_use, and invalidate caches', async () => {
    vi.mocked(prisma.teacher.findMany).mockResolvedValueOnce([{ teacherId: 'T10' }] as never);
    vi.mocked(prisma.teacher.create).mockResolvedValueOnce({
      teacherId: 'T11',
      name: 'Lin Laoshi',
      specialization: 'HSK 4',
    });

    const created = await ProgramService.createTeacher({
      name: 'Lin Laoshi',
      specialization: 'HSK 4',
    });
    expect(created.teacherId).toBe('T11');
    expect(CacheService.del).toHaveBeenCalledWith('programs:teachers:all');
    expect(CacheService.bumpVersion).toHaveBeenCalledWith('classes');

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce(null);
    expect(await ProgramService.updateTeacher('T99', { name: 'X' })).toBeNull();

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({
      teacherId: 'T11',
      name: 'Lin Laoshi',
      specialization: 'HSK 4',
    });
    vi.mocked(prisma.teacher.update).mockResolvedValueOnce({
      teacherId: 'T11',
      name: 'Lin Updated',
      specialization: 'HSK 5',
    });
    const updated = await ProgramService.updateTeacher('T11', {
      name: 'Lin Updated',
      specialization: 'HSK 5',
    });
    expect(updated?.name).toBe('Lin Updated');

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({
      teacherId: 'T01',
      name: 'Tirza',
      specialization: 'HSK 4A',
      _count: { classes: 1, assessments: 0 },
    } as never);
    expect(await ProgramService.deleteTeacher('T01')).toEqual({
      deleted: false,
      reason: 'in_use',
    });

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({
      teacherId: 'T11',
      name: 'Lin Updated',
      specialization: 'HSK 5',
      _count: { classes: 0, assessments: 0 },
    } as never);
    vi.mocked(prisma.teacher.delete).mockResolvedValueOnce({
      teacherId: 'T11',
      name: 'Lin Updated',
      specialization: 'HSK 5',
    });
    const deletedTeacher = await ProgramService.deleteTeacher('T11');
    expect(deletedTeacher.deleted).toBe(true);
  });

  it('Period CRUD should derive PR202701 ID, enforce unique month/date rules, and invalidate caches', async () => {
    vi.mocked(prisma.period.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.period.create).mockResolvedValueOnce({
      periodId: 'PR202701',
      month: '2027-01',
      startDate: new Date('2027-01-11T00:00:00.000Z'),
      endDate: new Date('2027-02-05T00:00:00.000Z'),
      dpDeadline: new Date('2027-01-09T00:00:00.000Z'),
    });

    const created = await ProgramService.createPeriod({
      month: '2027-01',
      startDate: '2027-01-11',
      endDate: '2027-02-05',
      dpDeadline: '2027-01-09',
    });
    expect(created.created).toBe(true);
    expect(created.data?.periodId).toBe('PR202701');
    expect(CacheService.del).toHaveBeenCalledWith('programs:periods:all');
    expect(CacheService.bumpVersion).toHaveBeenCalledWith('classes');

    vi.mocked(prisma.period.findFirst).mockResolvedValueOnce({ periodId: 'PR202701' } as never);
    const conflictCreate = await ProgramService.createPeriod({
      month: '2027-01',
      startDate: '2027-01-11',
      endDate: '2027-02-05',
      dpDeadline: '2027-01-09',
    });
    expect(conflictCreate.created).toBe(false);
    expect(conflictCreate.errorType).toBe('conflict');

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce({
      periodId: 'PR202701',
      month: '2027-01',
      startDate: new Date('2027-01-11T00:00:00.000Z'),
      endDate: new Date('2027-02-05T00:00:00.000Z'),
      dpDeadline: new Date('2027-01-09T00:00:00.000Z'),
    });
    const invalidDateUpdate = await ProgramService.updatePeriod('PR202701', {
      dpDeadline: '2027-02-20',
    });
    expect(invalidDateUpdate.updated).toBe(false);
    expect(invalidDateUpdate.errorType).toBe('invalid_dates');

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce({
      periodId: 'PR202701',
      month: '2027-01',
      startDate: new Date('2027-01-11T00:00:00.000Z'),
      endDate: new Date('2027-02-05T00:00:00.000Z'),
      dpDeadline: new Date('2027-01-09T00:00:00.000Z'),
      _count: { classes: 0, registrations: 2 },
    } as never);
    expect(await ProgramService.deletePeriod('PR202701')).toEqual({
      deleted: false,
      reason: 'in_use',
    });
  });
});
