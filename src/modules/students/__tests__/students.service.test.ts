import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StudentService } from '../students.service.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    student: {
      findMany: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from '../../../config/database.js';

const baseDate = new Date('2026-11-21T00:00:00.000Z');

const mockStudentRow = {
  studentId: 'HX-26101',
  studentCode: 'HX-2026-1041',
  fullName: 'Nadia Putri Maharani',
  phone: '0812-3456-7810',
  city: 'Surabaya',
  age: 22,
  highestHskCert: null,
  status: 'calon' as const,
  hasPretest: false,
  recommendedHsk: 'Belum ditentukan (Wajib Pre-Test)',
  isArchived: false,
  notes: null,
  registeredAt: baseDate,
  managedById: 'admin-uuid-123',
};

describe('StudentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generateNextStudentIdentifiers()', () => {
    it('should start at HX-26101 and HX-2026-0001 when database has no students', async () => {
      vi.mocked(prisma.student.findMany).mockResolvedValue([]);

      const ids = await StudentService.generateNextStudentIdentifiers();

      expect(ids).toEqual({
        studentId: 'HX-26101',
        studentCode: 'HX-2026-0001',
      });
    });

    it('should increment both HX-26xxx and HX-2026-xxxx from highest existing values', async () => {
      vi.mocked(prisma.student.findMany)
        .mockResolvedValueOnce([
          { ...mockStudentRow, studentId: 'HX-26101' },
          { ...mockStudentRow, studentId: 'HX-26106' },
        ])
        .mockResolvedValueOnce([
          { ...mockStudentRow, studentCode: 'HX-2026-0001' },
          { ...mockStudentRow, studentCode: 'HX-2026-1040' },
        ]);

      const ids = await StudentService.generateNextStudentIdentifiers();

      expect(ids).toEqual({
        studentId: 'HX-26107',
        studentCode: 'HX-2026-1041',
      });
    });
  });

  describe('getAllStudents()', () => {
    it('should return filtered students, status summary including selesai, and pagination meta', async () => {
      vi.mocked(prisma.student.findMany).mockResolvedValue([mockStudentRow]);
      vi.mocked(prisma.student.count).mockResolvedValue(1);
      vi.mocked(prisma.student.groupBy).mockResolvedValue([
        { status: 'calon', _count: { status: 2 } },
        { status: 'aktif', _count: { status: 3 } },
        { status: 'selesai', _count: { status: 4 } },
      ] as never);

      const result = await StudentService.getAllStudents({
        search: 'Nadia',
        status: 'calon',
        hasPretest: 'false',
        isArchived: 'false',
        page: 1,
        limit: 50,
      });

      expect(result.students).toHaveLength(1);
      expect(result.students[0].studentId).toBe('HX-26101');
      expect(result.summary).toEqual({
        total: 9,
        calon: 2,
        terdaftar: 0,
        aktif: 3,
        selesai: 4,
        batal: 0,
      });
      expect(result.pagination).toEqual({
        page: 1,
        limit: 50,
        totalItems: 1,
        totalPages: 1,
      });
    });
  });

  describe('getStudentById()', () => {
    it('should return null when student is not found', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(null);

      const result = await StudentService.getStudentById('HX-99999');

      expect(result).toBeNull();
    });

    it('should return student details including 6-score DS assessments and class schedule enrollments', async () => {
      const detailedStudent = {
        ...mockStudentRow,
        assessments: [
          {
            assessmentId: 'A0001',
            studentId: 'HX-26101',
            registrationId: 'G0006',
            assessmentType: 'pretest_wawancara' as const,
            requestedLevel: 'Shuo 4',
            evaluatorId: 'T04',
            assessmentDate: baseDate,
            pronunciationScore: 84.5,
            fluencyScore: 76,
            grammarScore: 72.5,
            vocabScore: 86.5,
            toneScore: 83.5,
            communicationScore: 77.5,
            totalScore: 80,
            modelSuggestedLevel: 'Shuo 3',
            confidenceScore: 0.91,
            finalLaoshiLevel: 'Shuo 4',
            laoshiNotes: null,
            isValidated: true,
          },
        ],
        enrollments: [
          {
            enrollmentId: 'E00001',
            registrationId: 'G0006',
            itemId: 'IT0001',
            studentId: 'HX-26101',
            classId: 'C0001',
            conflictChecked: true,
            quotaVerified: true,
            enrolledAt: baseDate,
            classSchedule: {
              groupName: 'A',
              room: 'Shanghai B',
              startTime: '18:15',
              endTime: '19:45',
              program: {
                programId: 'P01',
                programName: 'HSK 1',
                levelCode: 'HSK 1',
              },
              teacher: {
                name: 'Arvil',
              },
              period: {
                month: '2026-06',
              },
            },
          },
        ],
      };

      vi.mocked(prisma.student.findFirst).mockResolvedValue(detailedStudent as never);

      const result = await StudentService.getStudentById('HX-26101');

      expect(result).not.toBeNull();
      expect(result?.assessments).toHaveLength(1);
      expect(result?.assessments[0].pronunciationScore).toBe(84.5);
      expect(result?.assessments[0].finalLaoshiLevel).toBe('Shuo 4');
      expect(result?.enrolledClasses[0].classSchedule.room).toBe('Shanghai B');
      expect(result?.enrolledClasses[0].classSchedule.teacher.name).toBe('Arvil');
    });
  });

  describe('createStudent()', () => {
    it('should create student with generated IDs and default pending pretest label', async () => {
      vi.mocked(prisma.student.findMany)
        .mockResolvedValueOnce([{ ...mockStudentRow, studentId: 'HX-26106' }])
        .mockResolvedValueOnce([{ ...mockStudentRow, studentCode: 'HX-2026-1040' }]);
      vi.mocked(prisma.student.create).mockResolvedValue({
        ...mockStudentRow,
        studentId: 'HX-26107',
        studentCode: 'HX-2026-1041',
      });

      const result = await StudentService.createStudent(
        {
          fullName: 'Nadia Putri Maharani',
          phone: '0812-3456-7810',
          city: 'Surabaya',
          age: 22,
          status: 'calon',
          hasPretest: false,
        },
        'admin-uuid-123'
      );

      expect(result.studentId).toBe('HX-26107');
      expect(result.studentCode).toBe('HX-2026-1041');
      expect(prisma.student.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          studentId: 'HX-26107',
          studentCode: 'HX-2026-1041',
          recommendedHsk: 'Belum ditentukan (Wajib Pre-Test)',
          managedById: 'admin-uuid-123',
        }),
      });
    });

    it('should preserve explicit recommendedHsk when provided', async () => {
      vi.mocked(prisma.student.findMany).mockResolvedValue([]);
      vi.mocked(prisma.student.create).mockResolvedValue({
        ...mockStudentRow,
        hasPretest: true,
        recommendedHsk: 'HSK 3',
      });

      const result = await StudentService.createStudent(
        {
          fullName: 'Kevin Wijaya',
          phone: '0812-3456-7813',
          status: 'aktif',
          hasPretest: true,
          recommendedHsk: 'HSK 3',
        },
        'admin-uuid-123'
      );

      expect(result.recommendedHsk).toBe('HSK 3');
    });
  });

  describe('updateStudent()', () => {
    it('should return null when student does not exist', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(null);

      const result = await StudentService.updateStudent('HX-99999', { status: 'aktif' });

      expect(result).toBeNull();
      expect(prisma.student.update).not.toHaveBeenCalled();
    });

    it('should update student fields including status selesai and isArchived', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudentRow);
      vi.mocked(prisma.student.update).mockResolvedValue({
        ...mockStudentRow,
        status: 'selesai',
        isArchived: true,
        hasPretest: true,
        recommendedHsk: 'HSK 2',
      });

      const result = await StudentService.updateStudent('HX-26101', {
        status: 'selesai',
        isArchived: true,
        hasPretest: true,
        recommendedHsk: 'HSK 2',
      });

      expect(result?.status).toBe('selesai');
      expect(result?.isArchived).toBe(true);
    });
  });

  describe('deleteStudent()', () => {
    it('should return null when student does not exist', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(null);

      const result = await StudentService.deleteStudent('HX-99999');

      expect(result).toBeNull();
      expect(prisma.student.delete).not.toHaveBeenCalled();
    });

    it('should delete and return deleted student when student exists', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudentRow);
      vi.mocked(prisma.student.delete).mockResolvedValue(mockStudentRow);

      const result = await StudentService.deleteStudent('HX-26101');

      expect(result?.studentId).toBe('HX-26101');
    });
  });
});
