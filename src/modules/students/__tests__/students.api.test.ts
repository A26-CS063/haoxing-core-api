import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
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
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../../../config/redis.js', () => ({
  redisClient: null,
  isRedisConnected: false,
}));

import app from '../../../app.js';
import { prisma } from '../../../config/database.js';

const adminToken = jwt.sign(
  { userId: 'admin-uuid-123', email: 'admin@haoxing.id', role: 'admin' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const pemilikToken = jwt.sign(
  { userId: 'pemilik-uuid-456', email: 'pemilik@haoxing.id', role: 'pemilik' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const mockStudent = {
  studentId: 'HX-26107',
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
  registeredAt: new Date('2026-11-21T00:00:00.000Z'),
  managedById: 'admin-uuid-123',
};

describe('Students API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/v1/students', () => {
    it('should return 401 when Authorization header is missing', async () => {
      const res = await request(app).get('/api/v1/students');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return 200 with student list, summary, and pagination for pemilik role', async () => {
      vi.mocked(prisma.student.findMany).mockResolvedValue([mockStudent]);
      vi.mocked(prisma.student.count).mockResolvedValue(1);
      vi.mocked(prisma.student.groupBy).mockResolvedValue([
        { status: 'calon', _count: { status: 1 } },
      ] as never);

      const res = await request(app)
        .get('/api/v1/students')
        .set('Authorization', `Bearer ${pemilikToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.students).toHaveLength(1);
      expect(res.body.data.summary.calon).toBe(1);
      expect(res.body.data.pagination.totalItems).toBe(1);
    });

    it('should return 200 with search, status, hasPretest, and isArchived filters for admin role', async () => {
      vi.mocked(prisma.student.findMany).mockResolvedValue([mockStudent]);
      vi.mocked(prisma.student.count).mockResolvedValue(1);
      vi.mocked(prisma.student.groupBy).mockResolvedValue([
        { status: 'calon', _count: { status: 1 } },
      ] as never);

      const res = await request(app)
        .get('/api/v1/students?search=Nadia&status=Calon&hasPretest=false&isArchived=false')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(prisma.student.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: 'calon',
            hasPretest: false,
            isArchived: false,
          }),
        })
      );
    });

    it('should return 400 on invalid status filter parameter', async () => {
      const res = await request(app)
        .get('/api/v1/students?status=invalid')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/students/:id', () => {
    it('should return 200 with full student details', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue({
        ...mockStudent,
        assessments: [],
        enrollments: [],
      } as never);

      const res = await request(app)
        .get('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${pemilikToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.studentId).toBe('HX-26107');
      expect(res.body.data.assessments).toEqual([]);
    });

    it('should return 404 when student is not found', async () => {
      vi.mocked(prisma.student.findFirst).mockResolvedValue(null);

      const res = await request(app)
        .get('/api/v1/students/HX-99999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/students', () => {
    it('should return 201 when pemilik or laoshi creates a student', async () => {
      vi.mocked(prisma.student.findMany)
        .mockResolvedValueOnce([{ ...mockStudent, studentId: 'HX-26106' }])
        .mockResolvedValueOnce([{ ...mockStudent, studentCode: 'HX-2026-1040' }]);
      vi.mocked(prisma.student.create).mockResolvedValue(mockStudent);

      const res = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${pemilikToken}`)
        .send({
          fullName: 'Nadia Putri Maharani',
          phone: '0812-3456-7810',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should return 201 and create student when admin submits valid payload', async () => {
      vi.mocked(prisma.student.findMany)
        .mockResolvedValueOnce([{ ...mockStudent, studentId: 'HX-26106' }])
        .mockResolvedValueOnce([{ ...mockStudent, studentCode: 'HX-2026-1040' }]);
      vi.mocked(prisma.student.create).mockResolvedValue(mockStudent);

      const res = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Nadia Putri Maharani',
          phone: '0812-3456-7810',
          city: 'Surabaya',
          age: 22,
          status: 'Calon',
          hasPretest: false,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.studentId).toBe('HX-26107');
      expect(res.body.data.studentCode).toBe('HX-2026-1041');
    });

    it('should return 400 when fullName or phone is empty/whitespace', async () => {
      const res = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: '   ',
          phone: '',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.errors.fullName).toBeDefined();
      expect(res.body.errors.phone).toBeDefined();
    });
  });

  describe('PATCH /api/v1/students/:id', () => {
    it('should return 200 when pemilik updates a student', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudent);
      vi.mocked(prisma.student.update).mockResolvedValue({
        ...mockStudent,
        status: 'aktif',
      });

      const res = await request(app)
        .patch('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${pemilikToken}`)
        .send({ status: 'aktif' });

      expect(res.status).toBe(200);
    });

    it('should return 200 when admin updates student data', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudent);
      vi.mocked(prisma.student.update).mockResolvedValue({
        ...mockStudent,
        status: 'selesai',
        hasPretest: true,
        recommendedHsk: 'HSK 2',
      });

      const res = await request(app)
        .patch('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'selesai',
          hasPretest: true,
          recommendedHsk: 'HSK 2',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('selesai');
    });

    it('should return 400 on empty update body', async () => {
      const res = await request(app)
        .patch('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
    });

    it('should return 404 when student to update is not found', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(null);

      const res = await request(app)
        .patch('/api/v1/students/HX-99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'aktif' });

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/students/:id', () => {
    it('should return 200 when pemilik deletes a student', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudent);
      vi.mocked(prisma.student.delete).mockResolvedValue(mockStudent);

      const res = await request(app)
        .delete('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${pemilikToken}`);

      expect(res.status).toBe(200);
    });

    it('should return 200 when admin deletes existing student', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(mockStudent);
      vi.mocked(prisma.student.delete).mockResolvedValue(mockStudent);

      const res = await request(app)
        .delete('/api/v1/students/HX-26107')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should return 404 when student to delete is not found', async () => {
      vi.mocked(prisma.student.findUnique).mockResolvedValue(null);

      const res = await request(app)
        .delete('/api/v1/students/HX-99999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
    });
  });
});
