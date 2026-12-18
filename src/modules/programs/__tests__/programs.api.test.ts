import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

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
    classSchedule: {
      findMany: vi.fn(),
      count: vi.fn(),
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

describe('Programs & Public Catalog API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/public/programs should return active programs and reject invalid query', async () => {
    vi.mocked(prisma.program.findMany).mockResolvedValue([mockProgram] as never);

    const res = await request(app).get('/api/v1/public/programs?search=HSK');
    expect(res.status).toBe(200);
    expect(res.body.data[0].programId).toBe('P01');

    const bad = await request(app).get('/api/v1/public/programs?requiresPretest=invalid');
    expect(bad.status).toBe(400);
  });

  it('GET /api/v1/public/classes should return active schedules and reject invalid limit', async () => {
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
        program: mockProgram,
        teacher: { teacherId: 'T03', name: 'Arvil', specialization: 'HSK 1' },
        period: {
          periodId: 'PR202606',
          month: '2026-06',
          startDate: new Date('2026-06-12'),
          endDate: new Date('2026-07-09'),
        },
        _count: { enrollments: 5 },
      },
    ] as never);
    vi.mocked(prisma.classSchedule.count).mockResolvedValue(1);

    const res = await request(app).get('/api/v1/public/classes');
    expect(res.status).toBe(200);
    expect(res.body.data.classes[0].remainingQuota).toBe(10);

    const bad = await request(app).get('/api/v1/public/classes?limit=9999');
    expect(bad.status).toBe(400);
  });

  it('GET /api/v1/programs & /:id should validate auth, filters, and 404', async () => {
    const unauth = await request(app).get('/api/v1/programs');
    expect(unauth.status).toBe(401);

    const badFilter = await request(app)
      .get('/api/v1/programs?isActive=maybe')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badFilter.status).toBe(400);

    vi.mocked(prisma.program.findMany).mockResolvedValue([mockProgram] as never);
    const listRes = await request(app)
      .get('/api/v1/programs?programType=hsk')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRes.status).toBe(200);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(mockProgram as never);
    const detailOk = await request(app)
      .get('/api/v1/programs/P01')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailOk.status).toBe(200);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(null);
    const detailMissing = await request(app)
      .get('/api/v1/programs/P99')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailMissing.status).toBe(404);
  });

  it('POST / PATCH / DELETE /api/v1/programs should allow admin/pemilik/laoshi and handle all outcomes', async () => {
    const pemilikInvalid = await request(app)
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({});
    expect(pemilikInvalid.status).toBe(400);

    const invalidCreate = await request(app)
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ programName: '' });
    expect(invalidCreate.status).toBe(400);

    vi.mocked(prisma.program.findMany).mockResolvedValue([{ programId: 'P23' }] as never);
    vi.mocked(prisma.program.create).mockResolvedValue({
      ...mockProgram,
      programId: 'P24',
    } as never);

    const created = await request(app)
      .post('/api/v1/programs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        programName: 'HSK 5',
        programType: 'hsk',
        levelCode: 'HSK 5',
        availableModes: 'online',
        priceIdr: 1300000,
      });
    expect(created.status).toBe(201);

    const invalidUpdate = await request(app)
      .patch('/api/v1/programs/P01')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(invalidUpdate.status).toBe(400);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(null);
    const updateMissing = await request(app)
      .patch('/api/v1/programs/P99')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(updateMissing.status).toBe(404);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(mockProgram as never);
    vi.mocked(prisma.program.update).mockResolvedValueOnce({
      ...mockProgram,
      isActive: false,
    } as never);
    const updateOk = await request(app)
      .patch('/api/v1/programs/P01')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(updateOk.status).toBe(200);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({
      ...mockProgram,
      _count: { classes: 2, registrationItems: 0 },
    } as never);
    const deleteConflict = await request(app)
      .delete('/api/v1/programs/P01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteConflict.status).toBe(409);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce(null);
    const deleteMissing = await request(app)
      .delete('/api/v1/programs/P99')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteMissing.status).toBe(404);

    vi.mocked(prisma.program.findUnique).mockResolvedValueOnce({
      ...mockProgram,
      _count: { classes: 0, registrationItems: 0 },
    } as never);
    vi.mocked(prisma.program.delete).mockResolvedValueOnce(mockProgram as never);
    const deleteOk = await request(app)
      .delete('/api/v1/programs/P01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteOk.status).toBe(200);
  });

  it('GET /api/v1/programs/teachers & /periods should return reference lists', async () => {
    vi.mocked(prisma.teacher.findMany).mockResolvedValue([
      { teacherId: 'T01', name: 'Tirza', specialization: 'HSK 4A' },
    ]);
    vi.mocked(prisma.period.findMany).mockResolvedValue([
      {
        periodId: 'PR202612',
        month: '2026-12',
        startDate: new Date('2026-12-10'),
        endDate: new Date('2027-01-06'),
        dpDeadline: new Date('2026-12-09'),
      },
    ]);

    const tRes = await request(app)
      .get('/api/v1/programs/teachers')
      .set('Authorization', `Bearer ${pemilikToken}`);
    const pRes = await request(app)
      .get('/api/v1/programs/periods')
      .set('Authorization', `Bearer ${pemilikToken}`);

    expect(tRes.status).toBe(200);
    expect(pRes.status).toBe(200);
  });

  it('Teachers & Periods CRUD endpoints should enforce admin RBAC and handle all outcomes', async () => {
    const mockTeacher = { teacherId: 'T11', name: 'Lin Laoshi', specialization: 'HSK 4' };
    const mockPeriod = {
      periodId: 'PR202701',
      month: '2027-01',
      startDate: new Date('2027-01-11T00:00:00.000Z'),
      endDate: new Date('2027-02-05T00:00:00.000Z'),
      dpDeadline: new Date('2027-01-09T00:00:00.000Z'),
    };

    vi.mocked(prisma.teacher.findMany).mockResolvedValueOnce([{ teacherId: 'T11' }] as never);
    vi.mocked(prisma.teacher.create).mockResolvedValueOnce(mockTeacher);
    const pemilikCreateTeacher = await request(app)
      .post('/api/v1/programs/teachers')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({ name: 'Lin Laoshi', specialization: 'HSK 4' });
    expect(pemilikCreateTeacher.status).toBe(201);

    vi.mocked(prisma.period.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.period.create).mockResolvedValueOnce(mockPeriod);
    const pemilikCreatePeriod = await request(app)
      .post('/api/v1/programs/periods')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({
        month: '2027-01',
        startDate: '2027-01-11',
        endDate: '2027-02-05',
        dpDeadline: '2027-01-09',
      });
    expect(pemilikCreatePeriod.status).toBe(201);

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce(mockTeacher);
    const teacherDetail = await request(app)
      .get('/api/v1/programs/teachers/T11')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(teacherDetail.status).toBe(200);

    vi.mocked(prisma.teacher.findMany).mockResolvedValueOnce([{ teacherId: 'T10' }] as never);
    vi.mocked(prisma.teacher.create).mockResolvedValueOnce(mockTeacher);
    const createdTeacher = await request(app)
      .post('/api/v1/programs/teachers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Lin Laoshi', specialization: 'HSK 4' });
    expect(createdTeacher.status).toBe(201);
    expect(createdTeacher.body.data.teacherId).toBe('T11');

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce(mockTeacher);
    vi.mocked(prisma.teacher.update).mockResolvedValueOnce({
      ...mockTeacher,
      specialization: 'HSK 5',
    });
    const updatedTeacher = await request(app)
      .patch('/api/v1/programs/teachers/T11')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ specialization: 'HSK 5' });
    expect(updatedTeacher.status).toBe(200);

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({
      ...mockTeacher,
      _count: { classes: 1, assessments: 0 },
    } as never);
    const conflictDeleteTeacher = await request(app)
      .delete('/api/v1/programs/teachers/T11')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(conflictDeleteTeacher.status).toBe(409);

    vi.mocked(prisma.teacher.findUnique).mockResolvedValueOnce({
      ...mockTeacher,
      _count: { classes: 0, assessments: 0 },
    } as never);
    vi.mocked(prisma.teacher.delete).mockResolvedValueOnce(mockTeacher);
    const deletedTeacher = await request(app)
      .delete('/api/v1/programs/teachers/T11')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletedTeacher.status).toBe(200);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce(null);
    const periodMissing = await request(app)
      .get('/api/v1/programs/periods/PR999999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(periodMissing.status).toBe(404);

    vi.mocked(prisma.period.findFirst).mockResolvedValueOnce(null);
    vi.mocked(prisma.period.create).mockResolvedValueOnce(mockPeriod);
    const createdPeriod = await request(app)
      .post('/api/v1/programs/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        month: '2027-01',
        startDate: '2027-01-11',
        endDate: '2027-02-05',
        dpDeadline: '2027-01-09',
      });
    expect(createdPeriod.status).toBe(201);

    vi.mocked(prisma.period.findFirst).mockResolvedValueOnce(mockPeriod);
    const duplicatePeriod = await request(app)
      .post('/api/v1/programs/periods')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        month: '2027-01',
        startDate: '2027-01-11',
        endDate: '2027-02-05',
        dpDeadline: '2027-01-09',
      });
    expect(duplicatePeriod.status).toBe(409);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce(mockPeriod);
    vi.mocked(prisma.period.update).mockResolvedValueOnce({
      ...mockPeriod,
      dpDeadline: new Date('2027-01-10T00:00:00.000Z'),
    });
    const updatedPeriod = await request(app)
      .patch('/api/v1/programs/periods/PR202701')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dpDeadline: '2027-01-10' });
    expect(updatedPeriod.status).toBe(200);

    vi.mocked(prisma.period.findUnique).mockResolvedValueOnce({
      ...mockPeriod,
      _count: { classes: 0, registrations: 0 },
    } as never);
    vi.mocked(prisma.period.delete).mockResolvedValueOnce(mockPeriod);
    const deletedPeriod = await request(app)
      .delete('/api/v1/programs/periods/PR202701')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletedPeriod.status).toBe(200);
  });
});
