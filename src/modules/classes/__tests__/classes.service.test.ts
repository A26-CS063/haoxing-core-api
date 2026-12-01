import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClassService } from '../classes.service.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    period: { findUnique: vi.fn() },
    program: { findUnique: vi.fn() },
    teacher: { findUnique: vi.fn() },
    classSchedule: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from '../../../config/database.js';

const baseClassRow = {
  classId: 'C0001',
  periodId: 'PR202606',
  programId: 'P01',
  groupName: 'A',
  teacherId: 'T03',
  room: 'Shanghai B',
  startTime: '18:15',
  endTime: '19:45',
  quotaMax: 15,
  program: {
    programId: 'P01',
    programName: 'HSK 1',
    programType: 'hsk',
    levelCode: 'HSK 1',
    priceIdr: { toString: () => '750000' },
    availableModes: 'online,offline',
    requiresPretest: false,
  },
  teacher: {
    teacherId: 'T03',
    name: 'Arvil',
    specialization: 'HSK 1',
  },
  period: {
    periodId: 'PR202606',
    month: '2026-06',
    startDate: new Date('2026-06-12'),
    endDate: new Date('2026-07-09'),
  },
  _count: { enrollments: 5 },
};

describe('ClassService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('detectTeacherAndRoomConflicts()', () => {
    it('should detect both teacher and room time overlap in same period', async () => {
      vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([
        {
          classId: 'C0001',
          periodId: 'PR202606',
          programId: 'P01',
          groupName: 'A',
          teacherId: 'T03',
          room: 'Shanghai B',
          startTime: '18:15',
          endTime: '19:45',
          quotaMax: 15,
          program: { programName: 'HSK 1' },
          teacher: { name: 'Arvil' },
        },
      ] as never);

      const conflicts = await ClassService.detectTeacherAndRoomConflicts({
        periodId: 'PR202606',
        teacherId: 'T03',
        room: 'shanghai b',
        startTime: '19:00',
        endTime: '20:30',
      });

      expect(conflicts).toHaveLength(2);
      expect(conflicts.map((c) => c.conflictType)).toEqual(['teacher_schedule', 'room_schedule']);
    });

    it('should return empty array when times do not overlap', async () => {
      vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([
        {
          classId: 'C0001',
          periodId: 'PR202606',
          programId: 'P01',
          groupName: 'A',
          teacherId: 'T03',
          room: 'Shanghai B',
          startTime: '08:45',
          endTime: '10:15',
          quotaMax: 15,
          program: { programName: 'HSK 1' },
          teacher: { name: 'Arvil' },
        },
      ] as never);

      const conflicts = await ClassService.detectTeacherAndRoomConflicts({
        periodId: 'PR202606',
        teacherId: 'T03',
        room: 'Shanghai B',
        startTime: '10:15',
        endTime: '11:45',
      });

      expect(conflicts).toHaveLength(0);
    });
  });

  describe('createClass()', () => {
    it('should reject when period does not exist', async () => {
      vi.mocked(prisma.period.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.program.findUnique).mockResolvedValue({ programId: 'P01' } as never);
      vi.mocked(prisma.teacher.findUnique).mockResolvedValue({ teacherId: 'T03' } as never);

      const result = await ClassService.createClass({
        periodId: 'PR999999',
        programId: 'P01',
        groupName: 'A',
        teacherId: 'T03',
        room: 'Beijing A',
        startTime: '08:45',
        endTime: '10:15',
      });

      expect(result.created).toBe(false);
      expect(result.errorType).toBe('not_found');
    });

    it('should reject with conflict error when teacher already teaches at overlapping time', async () => {
      vi.mocked(prisma.period.findUnique).mockResolvedValue({ periodId: 'PR202606' } as never);
      vi.mocked(prisma.program.findUnique).mockResolvedValue({
        programId: 'P01',
        defaultQuota: 15,
      } as never);
      vi.mocked(prisma.teacher.findUnique).mockResolvedValue({ teacherId: 'T03' } as never);
      vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([
        {
          classId: 'C0001',
          periodId: 'PR202606',
          programId: 'P01',
          groupName: 'A',
          teacherId: 'T03',
          room: 'Beijing A',
          startTime: '18:15',
          endTime: '19:45',
          quotaMax: 15,
          program: { programName: 'HSK 1' },
          teacher: { name: 'Arvil' },
        },
      ] as never);

      const result = await ClassService.createClass({
        periodId: 'PR202606',
        programId: 'P01',
        groupName: 'B',
        teacherId: 'T03',
        room: 'Shanghai B',
        startTime: '18:30',
        endTime: '20:00',
      });

      expect(result.created).toBe(false);
      expect(result.errorType).toBe('conflict');
      expect(result.conflicts?.[0].conflictType).toBe('teacher_schedule');
    });

    it('should create class with sequential Cxxxx ID when no conflicts exist', async () => {
      vi.mocked(prisma.period.findUnique).mockResolvedValue({ periodId: 'PR202606' } as never);
      vi.mocked(prisma.program.findUnique).mockResolvedValue({
        programId: 'P01',
        defaultQuota: 15,
      } as never);
      vi.mocked(prisma.teacher.findUnique).mockResolvedValue({ teacherId: 'T03' } as never);
      vi.mocked(prisma.classSchedule.findMany)
        .mockResolvedValueOnce([] as never)
        .mockResolvedValueOnce([{ classId: 'C0194' }] as never);
      vi.mocked(prisma.classSchedule.create).mockResolvedValue({
        ...baseClassRow,
        classId: 'C0195',
      } as never);

      const result = await ClassService.createClass({
        periodId: 'PR202606',
        programId: 'P01',
        groupName: 'C',
        teacherId: 'T03',
        room: 'Beijing C',
        startTime: '08:45',
        endTime: '10:15',
      });

      expect(result.created).toBe(true);
      expect(result.data?.classId).toBe('C0195');
      expect(result.data?.remainingQuota).toBe(10);
    });
  });

  describe('updateClass() & deleteClass()', () => {
    it('should return invalid_time if updated endTime precedes existing startTime', async () => {
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(baseClassRow as never);

      const result = await ClassService.updateClass('C0001', { endTime: '17:00' });

      expect(result.updated).toBe(false);
      expect(result.errorType).toBe('invalid_time');
    });

    it('should prevent deleting class with existing enrollments', async () => {
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue({
        ...baseClassRow,
        _count: { enrollments: 3 },
      } as never);

      const result = await ClassService.deleteClass('C0001');

      expect(result.deleted).toBe(false);
      expect(result.reason).toBe('in_use');
    });
  });
});
