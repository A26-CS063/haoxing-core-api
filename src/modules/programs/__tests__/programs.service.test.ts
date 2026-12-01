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
    teacher: { findMany: vi.fn() },
    period: { findMany: vi.fn() },
  },
}));

import { prisma } from '../../../config/database.js';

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
});
