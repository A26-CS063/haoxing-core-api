import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    user: { findMany: vi.fn() },
    student: { findMany: vi.fn() },
    teacher: { findMany: vi.fn() },
    period: { findMany: vi.fn() },
    program: { findMany: vi.fn() },
    classSchedule: { findMany: vi.fn() },
    registration: { findMany: vi.fn() },
    registrationItem: { findMany: vi.fn() },
    enrollment: { findMany: vi.fn() },
    assessment: { findMany: vi.fn() },
    payment: { findMany: vi.fn() },
    ledger: { findMany: vi.fn() },
    refund: { findMany: vi.fn() },
    statusHistory: { findMany: vi.fn() },
    review: { findMany: vi.fn() },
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

function seedExportMocks() {
  vi.mocked(prisma.user.findMany).mockResolvedValue([
    {
      userId: 'u-1',
      userCode: 'U01',
      email: 'admin@haoxing.id',
      fullName: 'Administrator Haoxing',
      role: 'admin',
      isActive: true,
    },
  ] as never);
  vi.mocked(prisma.student.findMany).mockResolvedValue([
    {
      studentId: 'HX-26101',
      studentCode: 'HX-2026-0001',
      fullName: 'Nadia Putri',
      phone: '08123456789',
      city: 'Kediri',
      age: 20,
      highestHskCert: 'HSK 2',
      registeredAt: new Date('2026-12-01T00:00:00.000Z'),
      status: 'aktif',
      isArchived: false,
      notes: null,
    },
  ] as never);
  vi.mocked(prisma.teacher.findMany).mockResolvedValue([
    { teacherId: 'T01', name: 'Mei Laoshi', specialization: 'HSK 1' },
  ] as never);
  vi.mocked(prisma.period.findMany).mockResolvedValue([
    {
      periodId: 'PR202612',
      month: '2026-12',
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      endDate: new Date('2026-12-30T00:00:00.000Z'),
      dpDeadline: new Date('2026-12-01T00:00:00.000Z'),
    },
  ] as never);
  vi.mocked(prisma.program.findMany).mockResolvedValue([
    {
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
    },
  ] as never);
  vi.mocked(prisma.classSchedule.findMany).mockResolvedValue([
    {
      classId: 'C0001',
      periodId: 'PR202612',
      programId: 'P01',
      groupName: 'A',
      teacherId: 'T01',
      room: 'Shanghai B',
      startTime: '18:15',
      endTime: '19:45',
      quotaMax: 15,
    },
  ] as never);
  vi.mocked(prisma.registration.findMany).mockResolvedValue([
    {
      registrationId: 'G0001',
      studentId: 'HX-26101',
      periodId: 'PR202612',
      registeredDate: new Date('2026-12-01T00:00:00.000Z'),
      studentType: 'baru',
      learningMode: 'offline',
      needsDorm: false,
      status: 'terdaftar',
      pretestStatus: 'tidak_perlu',
      totalPriceIdr: { toString: () => '750000' },
    },
  ] as never);
  vi.mocked(prisma.registrationItem.findMany).mockResolvedValue([
    {
      itemId: 'IT0001',
      registrationId: 'G0001',
      programId: 'P01',
      requestedProgramId: 'P01',
      priceIdr: { toString: () => '750000' },
    },
  ] as never);
  vi.mocked(prisma.enrollment.findMany).mockResolvedValue([
    {
      enrollmentId: 'E00001',
      registrationId: 'G0001',
      itemId: 'IT0001',
      studentId: 'HX-26101',
      classId: 'C0001',
    },
  ] as never);
  vi.mocked(prisma.assessment.findMany).mockResolvedValue([
    {
      assessmentId: 'A0001',
      studentId: 'HX-26101',
      registrationId: 'G0001',
      assessmentType: 'pretest_wawancara',
      requestedLevel: 'Shuo 2',
      evaluatorId: 'T01',
      assessmentDate: new Date('2026-12-02T00:00:00.000Z'),
      pronunciationScore: 85,
      fluencyScore: 82,
      grammarScore: 80,
      vocabScore: 84,
      toneScore: 83,
      communicationScore: 86,
      totalScore: 83.3,
      modelSuggestedLevel: 'Shuo 2',
      finalLaoshiLevel: 'Shuo 2',
      laoshiNotes: 'Baik',
    },
  ] as never);
  vi.mocked(prisma.payment.findMany).mockResolvedValue([
    {
      paymentId: 'PY0001',
      registrationId: 'G0001',
      studentId: 'HX-26101',
      paidDate: new Date('2026-12-02T00:00:00.000Z'),
      amountIdr: { toString: () => '350000' },
      method: 'qris',
      paymentKind: 'dp',
      recordedBy: 'u-1',
    },
  ] as never);
  vi.mocked(prisma.ledger.findMany).mockResolvedValue([
    {
      txId: 'TX0001',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001 (dp)',
      amountIdr: { toString: () => '350000' },
      paymentId: 'PY0001',
    },
  ] as never);
  vi.mocked(prisma.refund.findMany).mockResolvedValue([] as never);
  vi.mocked(prisma.statusHistory.findMany).mockResolvedValue([
    {
      historyId: 'H00001',
      registrationId: 'G0001',
      studentId: 'HX-26101',
      oldStatus: null,
      newStatus: 'calon',
      cancelStage: null,
      reasonCategory: null,
      reasonNotes: null,
      changedById: 'u-1',
      changedAt: new Date('2026-12-01T09:00:00.000Z'),
    },
  ] as never);
  vi.mocked(prisma.review.findMany).mockResolvedValue([
    {
      reviewId: 'RV0001',
      studentId: 'HX-26101',
      reviewDate: new Date('2026-12-05T00:00:00.000Z'),
      rating: 5,
      reviewText: 'Mantap',
      sentimentLabel: 'positif',
      labelSource: 'manual',
    },
  ] as never);
}

describe('Data Science ZIP Export Endpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    seedExportMocks();
  });

  it('should reject unauthenticated (401) and laoshi (403)', async () => {
    const noAuth = await request(app).get('/api/v1/export/dataset');
    expect(noAuth.status).toBe(401);

    const laoshiRes = await request(app)
      .get('/api/v1/export/dataset')
      .set('Authorization', `Bearer ${laoshiToken}`);
    expect(laoshiRes.status).toBe(403);
  });

  it('should return a valid ZIP containing all 18 clean/*.csv files for admin and pemilik', async () => {
    const adminRes = await request(app)
      .get('/api/v1/export/dataset')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(adminRes.status).toBe(200);
    expect(adminRes.headers['content-type']).toContain('application/zip');
    expect(adminRes.headers['content-disposition']).toContain('haoxing_data_bersih_');

    const zipBuf = adminRes.body as Buffer;
    // PKZIP local file header signature
    expect(zipBuf.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));

    const expectedFiles = [
      'clean/assessments.csv',
      'clean/classes.csv',
      'clean/enrollments.csv',
      'clean/laporan_bulanan.csv',
      'clean/ledger.csv',
      'clean/payments.csv',
      'clean/periods.csv',
      'clean/programs.csv',
      'clean/quarantine.csv',
      'clean/refunds.csv',
      'clean/registration_items.csv',
      'clean/registration_payment_summary.csv',
      'clean/registrations.csv',
      'clean/reviews.csv',
      'clean/status_history.csv',
      'clean/students.csv',
      'clean/teachers.csv',
      'clean/users.csv',
    ];

    for (const fileName of expectedFiles) {
      expect(zipBuf.includes(Buffer.from(fileName, 'utf8'))).toBe(true);
    }

    const pemilikRes = await request(app)
      .get('/api/v1/export/dataset')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(pemilikRes.status).toBe(200);
  });
});
