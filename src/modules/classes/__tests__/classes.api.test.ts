import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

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

const mockClass = {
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
  teacher: { teacherId: 'T03', name: 'Arvil', specialization: 'HSK 1' },
  period: {
    periodId: 'PR202606',
    month: '2026-06',
    startDate: new Date('2026-06-12'),
    endDate: new Date('2026-07-09'),
  },
  _count: { enrollments: 15 },
};

describe('Classes API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/classes should handle filters and invalid query', async () => {
    vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([mockClass] as never);
    vi.mocked(prisma.classSchedule.count).mockResolvedValue(1);

    const res = await request(app)
      .get('/api/v1/classes?periodId=PR202606&programId=P01&teacherId=T03&search=Shanghai')
      .set('Authorization', `Bearer ${pemilikToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.classes[0].isFull).toBe(true);

    const bad = await request(app)
      .get('/api/v1/classes?page=0')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(bad.status).toBe(400);
  });

  it('GET /api/v1/classes/:id should return 200 with enrolled students and 404 when missing', async () => {
    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce({
      ...mockClass,
      enrollments: [
        {
          enrollmentId: 'E00001',
          enrolledAt: new Date('2026-06-01'),
          student: {
            studentId: 'S0001',
            studentCode: 'HX-2026-0001',
            fullName: 'Yolanda Tanoto',
            status: 'aktif',
          },
        },
      ],
    } as never);

    const okRes = await request(app)
      .get('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.enrollments).toHaveLength(1);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(null);
    const notFoundRes = await request(app)
      .get('/api/v1/classes/C9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notFoundRes.status).toBe(404);
  });

  it('POST /api/v1/classes should validate body, detect conflicts, handle 404, and create when clear', async () => {
    const pemilikBadBody = await request(app)
      .post('/api/v1/classes')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({});
    expect(pemilikBadBody.status).toBe(400);

    const badBody = await request(app)
      .post('/api/v1/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ periodId: '' });
    expect(badBody.status).toBe(400);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce(null);
    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({ programId: 'P01' } as never);
    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({ teacherId: 'T03' } as never);
    const missingPeriod = await request(app)
      .post('/api/v1/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        periodId: 'PR999999',
        programId: 'P01',
        groupName: 'B',
        teacherId: 'T03',
        room: 'Shanghai B',
        startTime: '08:45',
        endTime: '10:15',
      });
    expect(missingPeriod.status).toBe(404);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce({ periodId: 'PR202606' } as never);
    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({
      programId: 'P01',
      defaultQuota: 15,
    } as never);
    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({ teacherId: 'T03' } as never);
    vi.mocked(prisma.classSchedule.findMany).mockResolvedValueOnce([mockClass] as never);

    const conflict = await request(app)
      .post('/api/v1/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        periodId: 'PR202606',
        programId: 'P01',
        groupName: 'B',
        teacherId: 'T03',
        room: 'Shanghai B',
        startTime: '18:30',
        endTime: '20:00',
      });
    expect(conflict.status).toBe(409);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce({ periodId: 'PR202606' } as never);
    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({
      programId: 'P01',
      defaultQuota: 15,
    } as never);
    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({ teacherId: 'T03' } as never);
    vi.mocked(prisma.classSchedule.findMany)
      .mockResolvedValueOnce([] as never)
      .mockResolvedValueOnce([{ classId: 'C0001' }] as never);
    vi.mocked(prisma.classSchedule.create).mockResolvedValueOnce({
      ...mockClass,
      classId: 'C0002',
    } as never);

    const created = await request(app)
      .post('/api/v1/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        periodId: 'PR202606',
        programId: 'P01',
        groupName: 'B',
        teacherId: 'T03',
        room: 'Beijing B',
        startTime: '08:45',
        endTime: '10:15',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.classId).toBe('C0002');
  });

  it('PATCH & DELETE /api/v1/classes/:id should cover validation, conflict, 404, and success', async () => {
    const badPatch = await request(app)
      .patch('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(badPatch.status).toBe(400);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(null);
    const missingPatch = await request(app)
      .patch('/api/v1/classes/C9999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ room: 'Beijing C' });
    expect(missingPatch.status).toBe(404);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockClass as never);
    const badTime = await request(app)
      .patch('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ endTime: '17:00' });
    expect(badTime.status).toBe(400);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(mockClass as never);
    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({ teacherId: 'T03' } as never);
    vi.mocked(prisma.classSchedule.findMany).mockResolvedValueOnce([] as never);
    vi.mocked(prisma.classSchedule.update).mockResolvedValueOnce({
      ...mockClass,
      room: 'Guangzhou A',
    } as never);
    const patchOk = await request(app)
      .patch('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ teacherId: 'T03', room: 'Guangzhou A' });
    expect(patchOk.status).toBe(200);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce(null);
    const delMissing = await request(app)
      .delete('/api/v1/classes/C9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delMissing.status).toBe(404);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce({
      ...mockClass,
      _count: { enrollments: 2 },
    } as never);
    const delInUse = await request(app)
      .delete('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delInUse.status).toBe(409);

    vi.mocked(prisma.classSchedule.findUnique).mockResolvedValueOnce({
      ...mockClass,
      _count: { enrollments: 0 },
    } as never);
    vi.mocked(prisma.classSchedule.delete).mockResolvedValueOnce(mockClass as never);
    const delOk = await request(app)
      .delete('/api/v1/classes/C0001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delOk.status).toBe(200);
  });
});
