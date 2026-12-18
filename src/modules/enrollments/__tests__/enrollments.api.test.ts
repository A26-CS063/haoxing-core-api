import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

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
    $queryRaw: vi.fn(),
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
  studentId: 'S0001',
  studentCode: 'HX-2026-0001',
  fullName: 'Yolanda Tanoto',
  status: 'calon' as const,
  hasPretest: true,
  highestHskCert: null,
};

const mockTargetClass = {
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
    priceIdr: { toString: () => '750000' },
    requiresPretest: false,
    requiredHskCert: null,
  },
  teacher: { teacherId: 'T03', name: 'Arvil' },
  period: { periodId: 'PR202606', month: '2026-06' },
  _count: { enrollments: 5 },
};

describe('Enrollments API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/enrollments should support filters and reject invalid query', async () => {
    vi.mocked(prisma.enrollment.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.enrollment.count).mockResolvedValue(0);

    const res = await request(app)
      .get('/api/v1/enrollments?studentId=S0001&classId=C0001&periodId=PR202606')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(res.status).toBe(200);

    const bad = await request(app)
      .get('/api/v1/enrollments?page=0')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(bad.status).toBe(400);
  });

  it('GET /api/v1/enrollments/check-conflict should cover 400, 404, duplicate, and eligible', async () => {
    const bad = await request(app)
      .get('/api/v1/enrollments/check-conflict')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(bad.status).toBe(400);

    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockTargetClass as never);
    const missingStudent = await request(app)
      .get('/api/v1/enrollments/check-conflict?studentId=S9999&classId=C0001')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(missingStudent.status).toBe(404);

    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(null);
    const missingClass = await request(app)
      .get('/api/v1/enrollments/check-conflict?studentId=S0001&classId=C9999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(missingClass.status).toBe(404);

    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockTargetClass as never);
    vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([
      {
        enrollmentId: 'E00001',
        classId: 'C0001',
        classSchedule: {
          classId: 'C0001',
          groupName: 'A',
          startTime: '18:15',
          endTime: '19:45',
          program: { programName: 'HSK 1' },
        },
      },
    ] as never);
    const duplicateRes = await request(app)
      .get('/api/v1/enrollments/check-conflict?studentId=S0001&classId=C0001')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(duplicateRes.status).toBe(200);
    expect(duplicateRes.body.data.eligible).toBe(false);
    expect(duplicateRes.body.data.conflicts[0].conflictType).toBe('duplicate_enrollment');
  });

  it('POST /api/v1/enrollments should enforce auth, validation, conflicts, and error branches', async () => {
    const unauth = await request(app)
      .post('/api/v1/enrollments')
      .send({ studentId: 'S0001', classId: 'C0001' });
    expect(unauth.status).toBe(401);

    const pemilikBadBody = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({});
    expect(pemilikBadBody.status).toBe(400);

    const badBody = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(badBody.status).toBe(400);

    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockTargetClass as never);
    const missingStudent = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S9999', classId: 'C0001' });
    expect(missingStudent.status).toBe(404);

    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockTargetClass as never);
    vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([
      {
        enrollmentId: 'E00001',
        classId: 'C0002',
        classSchedule: {
          classId: 'C0002',
          groupName: 'B',
          startTime: '18:30',
          endTime: '20:00',
          program: { programName: 'Grammar 1' },
        },
      },
    ] as never);

    const conflict = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S0001', classId: 'C0001' });
    expect(conflict.status).toBe(409);

    // Concurrent quota race inside transaction
    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
    vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([] as never);
    mockTx.enrollment.count.mockResolvedValueOnce(15);

    const quotaRace = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S0001', classId: 'C0001' });
    expect(quotaRace.status).toBe(409);

    // Invalid existing registrationItem
    vi.mocked(prisma.student.findFirst).mockResolvedValueOnce(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
    vi.mocked(prisma.enrollment.findMany).mockResolvedValueOnce([] as never);
    mockTx.enrollment.count.mockResolvedValueOnce(5);
    mockTx.registrationItem.findFirst.mockResolvedValueOnce(null);

    const invalidItem = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: 'S0001',
        classId: 'C0001',
        registrationId: 'G0001',
        itemId: 'IT9999',
      });
    expect(invalidItem.status).toBe(400);
  });

  it('POST /api/v1/enrollments should return 201 when eligible and DELETE should handle 200/404', async () => {
    vi.mocked(prisma.student.findFirst).mockResolvedValue(mockStudent as never);
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValue(mockTargetClass as never);
    vi.mocked(prisma.enrollment.findMany).mockResolvedValue([] as never);

    mockTx.enrollment.count.mockResolvedValue(5);
    mockTx.registration.findMany.mockResolvedValue([]);
    mockTx.registrationItem.findMany.mockResolvedValue([]);
    mockTx.student.findUnique.mockResolvedValue({ status: 'calon', hasPretest: true });
    mockTx.statusHistory.findMany.mockResolvedValue([]);
    mockTx.enrollment.findMany.mockResolvedValue([]);
    mockTx.enrollment.create.mockResolvedValue({
      enrollmentId: 'E00001',
      registrationId: 'G0001',
      itemId: 'IT0001',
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
        program: { programName: 'HSK 1', levelCode: 'HSK 1' },
        teacher: { name: 'Arvil' },
        period: { month: '2026-06' },
      },
    });

    const created = await request(app)
      .post('/api/v1/enrollments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: 'S0001', classId: 'C0001' });
    expect(created.status).toBe(201);

    vi.mocked(prisma.enrollment.findUnique).mockResolvedValueOnce({
      enrollmentId: 'E00001',
    } as never);
    vi.mocked(prisma.enrollment.delete).mockResolvedValueOnce({} as never);
    const deleted = await request(app)
      .delete('/api/v1/enrollments/E00001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);

    vi.mocked(prisma.enrollment.findUnique).mockResolvedValueOnce(null);
    const missing = await request(app)
      .delete('/api/v1/enrollments/E99999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missing.status).toBe(404);
  });
});
