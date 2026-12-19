import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    student: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
    enrollment: {
      findMany: vi.fn(),
    },
    statusHistory: {
      findMany: vi.fn(),
    },
    classSchedule: {
      findMany: vi.fn(),
    },
    assessment: {
      findMany: vi.fn(),
    },
    review: {
      findMany: vi.fn(),
    },
    ledger: {
      findMany: vi.fn(),
    },
    payment: {
      findMany: vi.fn(),
      aggregate: vi.fn(),
    },
    refund: {
      findMany: vi.fn(),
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

const laoshiToken = jwt.sign(
  { userId: 'laoshi-uuid-789', email: 'laoshi@haoxing.id', role: 'laoshi' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

function seedAnalyticsMocks() {
  vi.mocked(prisma.student.findMany).mockResolvedValue([
    { registeredAt: new Date('2026-07-05T00:00:00.000Z') },
    { registeredAt: new Date('2026-12-01T00:00:00.000Z') },
  ] as never);
  vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
    { enrolledAt: new Date('2026-12-05T00:00:00.000Z') },
  ] as never);
  vi.mocked(prisma.statusHistory.findMany).mockResolvedValue([
    { changedAt: new Date('2026-12-10T00:00:00.000Z') },
  ] as never);
  vi.mocked(prisma.student.groupBy).mockResolvedValue([
    { status: 'aktif', _count: { status: 10 } },
    { status: 'calon', _count: { status: 3 } },
  ] as never);

  vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([
    {
      classId: 'C0001',
      groupName: 'Pagi A',
      quotaMax: 15,
      program: { programName: 'HSK 1 Reguler' },
      teacher: { teacherId: 'T01', name: 'Mei Laoshi' },
      enrollments: [{ enrollmentId: 'E001' }, { enrollmentId: 'E002' }],
    },
  ] as never);

  vi.mocked(prisma.assessment.findMany).mockResolvedValue([
    {
      totalScore: 85,
      isValidated: true,
      modelSuggestedLevel: 'Shuo 3',
      finalLaoshiLevel: 'Shuo 3',
    },
    {
      totalScore: 55,
      isValidated: false,
      modelSuggestedLevel: 'Shuo 1',
      finalLaoshiLevel: null,
    },
  ] as never);

  vi.mocked(prisma.review.findMany).mockResolvedValue([
    { rating: 5, sentimentLabel: 'positif' },
    { rating: 4, sentimentLabel: null },
    { rating: 2, sentimentLabel: 'negatif' },
  ] as never);

  vi.mocked(prisma.ledger.findMany).mockResolvedValue([
    {
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      amountIdr: { toString: () => '1500000' },
    },
    {
      txDate: new Date('2026-12-03T00:00:00.000Z'),
      txType: 'keluar',
      category: 'gaji_pengajar',
      amountIdr: { toString: () => '500000' },
    },
  ] as never);

  vi.mocked(prisma.payment.findMany).mockResolvedValue([
    {
      method: 'transfer',
      paymentKind: 'pelunasan',
      amountIdr: { toString: () => '1000000' },
    },
    {
      method: 'qris',
      paymentKind: 'dp',
      amountIdr: { toString: () => '500000' },
    },
  ] as never);

  vi.mocked(prisma.refund.findMany).mockResolvedValue([
    {
      registrationId: 'G0001',
      requestDate: new Date('2026-12-04T00:00:00.000Z'),
      isEligible: true,
    },
    {
      registrationId: 'G0002',
      requestDate: new Date('2026-12-05T00:00:00.000Z'),
      isEligible: false,
    },
  ] as never);

  vi.mocked(prisma.payment.aggregate).mockResolvedValue({
    _sum: { amountIdr: { toString: () => '350000' } },
  } as never);
}

describe('Analytics API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    seedAnalyticsMocks();
  });

  it('should enforce authentication (401) and validate query parameters (400)', async () => {
    const noAuth = await request(app).get('/api/v1/analytics/overview');
    expect(noAuth.status).toBe(401);

    const badPeriod = await request(app)
      .get('/api/v1/analytics/overview?period=99m')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badPeriod.status).toBe(400);

    const badRange = await request(app)
      .get('/api/analytics/students?startDate=2026-12-10&endDate=2026-12-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badRange.status).toBe(400);
  });

  it('GET /api/v1/analytics/overview & /api/analytics/overview should include finance for admin/pemilik and omit finance* for laoshi', async () => {
    const pemilikRes = await request(app)
      .get('/api/v1/analytics/overview?period=6m')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(pemilikRes.status).toBe(200);
    expect(pemilikRes.body.data.period).toBe('6m');
    expect(pemilikRes.body.data.studentTrends).toHaveLength(6);
    expect(pemilikRes.body.data.financeCashflow).toBeDefined();
    expect(pemilikRes.body.data.financePaymentMethods).toBeDefined();
    expect(pemilikRes.body.data.financeRefundSummary.totalRefundAmountIdr).toBe(350000);

    const laoshiRes = await request(app)
      .get('/api/analytics/overview?period=3m')
      .set('Authorization', `Bearer ${laoshiToken}`);
    expect(laoshiRes.status).toBe(200);
    expect(laoshiRes.body.data.period).toBe('3m');
    expect(laoshiRes.body.data.studentTrends).toHaveLength(3);
    expect(laoshiRes.body.data.financeCashflow).toBeUndefined();
    expect(laoshiRes.body.data.financePaymentMethods).toBeUndefined();
    expect(laoshiRes.body.data.financePaymentKinds).toBeUndefined();
    expect(laoshiRes.body.data.financeExpenseCategories).toBeUndefined();
    expect(laoshiRes.body.data.financeRefundSummary).toBeUndefined();
    expect(laoshiRes.body.data.financeRefundTrends).toBeUndefined();
  });

  it('GET /api/v1/analytics/finance should return 403 for laoshi and 200 for admin/pemilik', async () => {
    const laoshiRes = await request(app)
      .get('/api/v1/analytics/finance')
      .set('Authorization', `Bearer ${laoshiToken}`);
    expect(laoshiRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/analytics/finance?startDate=2026-11-01&endDate=2026-12-31')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.financeCashflow).toHaveLength(2);
    expect(adminRes.body.data.financeRefundSummary).toEqual({
      totalRequests: 2,
      eligibleCount: 1,
      ineligibleCount: 1,
      totalRefundAmountIdr: 350000,
    });
  });

  it('Modular analytics endpoints (/students, /classes, /assessments, /reviews) should work for laoshi', async () => {
    const [studentsRes, classesRes, assessmentsRes, reviewsRes] = await Promise.all([
      request(app).get('/api/v1/analytics/students').set('Authorization', `Bearer ${laoshiToken}`),
      request(app).get('/api/v1/analytics/classes').set('Authorization', `Bearer ${laoshiToken}`),
      request(app)
        .get('/api/v1/analytics/assessments')
        .set('Authorization', `Bearer ${laoshiToken}`),
      request(app).get('/api/v1/analytics/reviews').set('Authorization', `Bearer ${laoshiToken}`),
    ]);

    expect(studentsRes.status).toBe(200);
    expect(studentsRes.body.data.studentStatuses[0]).toEqual({
      key: 'aktif',
      label: 'Aktif',
      count: 10,
      tone: 'success',
    });

    expect(classesRes.status).toBe(200);
    expect(classesRes.body.data.classOccupancy[0].occupancyRate).toBe(13);
    expect(classesRes.body.data.teacherWorkloads[0].totalStudents).toBe(2);

    expect(assessmentsRes.status).toBe(200);
    expect(assessmentsRes.body.data.assessmentSummary).toEqual({
      totalAssessments: 2,
      validatedByLaoshi: 1,
      pendingValidation: 1,
      averageScore: 70,
      aiAgreementRate: 100,
    });

    expect(reviewsRes.status).toBe(200);
    expect(reviewsRes.body.data.reviewSummary).toEqual({
      totalReviews: 3,
      averageRating: 3.7,
      positifCount: 1,
      negatifCount: 1,
      unlabeledCount: 1,
    });
  });
});
