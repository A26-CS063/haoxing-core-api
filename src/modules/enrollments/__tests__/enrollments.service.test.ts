import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EnrollmentService } from '../enrollments.service.js';

const mockTx = {
  enrollment: {
    count: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  registration: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  registrationItem: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  student: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  statusHistory: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
};

vi.mock('../../../config/database.js', () => ({
  prisma: {
    student: { findFirst: vi.fn() },
    classSchedule: { findUnique: vi.fn() },
    enrollment: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
  },
}));

import { prisma } from '../../../config/database.js';

const mockStudent = {
  studentId: 'S0001',
  studentCode: 'HX-2026-0001',
  fullName: 'Yolanda Tanoto',
  status: 'calon' as const,
  hasPretest: false,
  highestHskCert: null,
};

const mockTargetClass = {
  classId: 'C0001',
  periodId: 'PR202606',
  programId: 'P13',
  groupName: 'A',
  teacherId: 'T03',
  room: 'Shanghai B',
  startTime: '18:15',
  endTime: '19:45',
  quotaMax: 15,
  program: {
    programId: 'P13',
    programName: 'Shuo 3',
    priceIdr: { toString: () => '400000' },
    requiresPretest: true,
    requiredHskCert: 'HSK 2',
  },
  teacher: { teacherId: 'T03', name: 'Arvil' },
  period: { periodId: 'PR202606', month: '2026-06' },
  _count: { enrollments: 10 },
};

describe('EnrollmentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('checkEligibilityAndConflicts()', () => {
    it('should detect full quota conflict', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(mockStudent as never);
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue({
        ...mockTargetClass,
        _count: { enrollments: 15 },
      } as never);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([] as never);

      const check = await EnrollmentService.checkEligibilityAndConflicts('S0001', 'C0001');

      expect(check.found).toBe(true);
      expect(check.result?.eligible).toBe(false);
      expect(check.result?.conflicts[0].conflictType).toBe('quota_full');
      expect(check.result?.warnings).toHaveLength(2);
    });

    it('should detect overlapping student schedule in the same period', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(mockStudent as never);
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
        {
          enrollmentId: 'E00001',
          classId: 'C0002',
          classSchedule: {
            classId: 'C0002',
            groupName: 'B',
            startTime: '19:00',
            endTime: '20:30',
            program: { programName: 'HSK 2' },
          },
        },
      ] as never);

      const check = await EnrollmentService.checkEligibilityAndConflicts('S0001', 'C0001');

      expect(check.result?.eligible).toBe(false);
      expect(check.result?.conflicts[0].conflictType).toBe('student_schedule');
    });

    it('should pass when quota available and no overlapping classes exist', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue({
        ...mockStudent,
        hasPretest: true,
        highestHskCert: 'HSK 2',
      } as never);
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
        {
          enrollmentId: 'E00001',
          classId: 'C0002',
          classSchedule: {
            classId: 'C0002',
            groupName: 'B',
            startTime: '08:45',
            endTime: '10:15',
            program: { programName: 'HSK 2' },
          },
        },
      ] as never);

      const check = await EnrollmentService.checkEligibilityAndConflicts('S0001', 'C0001');

      expect(check.result?.eligible).toBe(true);
      expect(check.result?.conflicts).toHaveLength(0);
      expect(check.result?.warnings).toHaveLength(0);
    });
  });

  describe('createEnrollment()', () => {
    it('should create registration, registration item, status history, and enrollment when eligible', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(mockStudent as never);
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([] as never);

      mockTx.enrollment.count.mockResolvedValue(10);
      mockTx.registration.findMany.mockResolvedValue([{ registrationId: 'G0001' }]);
      mockTx.registrationItem.findMany.mockResolvedValue([{ itemId: 'IT0001' }]);
      mockTx.student.findUnique.mockResolvedValue({ status: 'calon', hasPretest: false });
      mockTx.statusHistory.findMany.mockResolvedValue([{ historyId: 'H00001' }]);
      mockTx.enrollment.findMany.mockResolvedValue([{ enrollmentId: 'E00001' }]);
      mockTx.enrollment.create.mockResolvedValue({
        enrollmentId: 'E00002',
        registrationId: 'G0002',
        itemId: 'IT0002',
        studentId: 'S0001',
        classId: 'C0001',
        conflictChecked: true,
        quotaVerified: true,
        enrolledAt: new Date(),
        classSchedule: {
          classId: 'C0001',
          groupName: 'A',
          room: 'Shanghai B',
          startTime: '18:15',
          endTime: '19:45',
          program: { programName: 'Shuo 3', levelCode: 'Shuo 3' },
          teacher: { name: 'Arvil' },
          period: { month: '2026-06' },
        },
      });

      const result = await EnrollmentService.createEnrollment(
        {
          studentId: 'S0001',
          classId: 'C0001',
          learningMode: 'offline',
          needsDorm: false,
        },
        'admin-uuid-123'
      );

      expect(result.enrolled).toBe(true);
      expect(result.data?.enrollmentId).toBe('E00002');
      expect(result.data?.quotaVerified).toBe(true);
      expect(result.data?.conflictChecked).toBe(true);
      expect(mockTx.student.update).toHaveBeenCalledWith({
        where: { studentId: 'S0001' },
        data: { status: 'terdaftar' },
      });
    });

    it('should return conflict error without opening transaction when quota is full', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(mockStudent as never);
      vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue({
        ...mockTargetClass,
        _count: { enrollments: 15 },
      } as never);
      vi.mocked(prisma.enrollment.findMany).mockResolvedValue([] as never);

      const result = await EnrollmentService.createEnrollment(
        {
          studentId: 'S0001',
          classId: 'C0001',
          learningMode: 'offline',
          needsDorm: false,
        },
        'admin-uuid-123'
      );

      expect(result.enrolled).toBe(false);
      expect(result.errorType).toBe('conflict');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
