import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

const txMock = {
  registration: { findUnique: vi.fn() },
  payment: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
    aggregate: vi.fn(),
  },
  ledger: {
    findMany: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  refund: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  enrollment: {
    count: vi.fn(),
  },
};

vi.mock('../../../config/database.js', () => ({
  prisma: {
    $transaction: vi.fn((callback: (tx: typeof txMock) => unknown) => callback(txMock)),
    payment: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      aggregate: vi.fn(),
    },
    ledger: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      aggregate: vi.fn(),
    },
    refund: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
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

describe('Finance API Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should enforce auth and block laoshi (403) on finance routes while allowing admin and pemilik', async () => {
    const unauth = await request(app).get('/api/v1/finance/payments');
    expect(unauth.status).toBe(401);

    const laoshiGet = await request(app)
      .get('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${laoshiToken}`);
    expect(laoshiGet.status).toBe(403);

    const laoshiPost = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${laoshiToken}`)
      .send({
        registrationId: 'G0001',
        amountIdr: 500000,
        method: 'qris',
        paymentKind: 'dp',
      });
    expect(laoshiPost.status).toBe(403);

    const laoshiPatchRefund = await request(app)
      .patch('/api/v1/finance/refunds/R001')
      .set('Authorization', `Bearer ${laoshiToken}`)
      .send({ isEligible: true });
    expect(laoshiPatchRefund.status).toBe(403);

    const laoshiReport = await request(app)
      .get('/api/v1/finance/reports/summary')
      .set('Authorization', `Bearer ${laoshiToken}`);
    expect(laoshiReport.status).toBe(403);
  });

  it('Payments endpoints should cover list, detail, create, delete, validation, and 404 branches', async () => {
    const badQuery = await request(app)
      .get('/api/v1/finance/payments?page=0')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badQuery.status).toBe(400);

    vi.mocked(prisma.payment.count).mockResolvedValue(1);
    vi.mocked(prisma.payment.findMany).mockResolvedValue([
      {
        paymentId: 'PY0001',
        registrationId: 'G0001',
        studentId: 'S0001',
        paidDate: new Date('2026-05-17T00:00:00.000Z'),
        amountIdr: { toString: () => '150000' },
        method: 'tunai',
        paymentKind: 'dp',
        recordedBy: 'admin-uuid-123',
        student: { fullName: 'Budi' },
        ledgerEntries: [{ txId: 'TX0001' }],
      } as never,
    ]);
    vi.mocked(prisma.payment.aggregate).mockResolvedValue({
      _sum: { amountIdr: { toString: () => '150000' } },
    } as never);

    const listRes = await request(app)
      .get('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.payments).toHaveLength(1);

    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce({
      paymentId: 'PY0001',
      registrationId: 'G0001',
      studentId: 'S0001',
      paidDate: new Date('2026-05-17T00:00:00.000Z'),
      amountIdr: { toString: () => '150000' },
      method: 'tunai',
      paymentKind: 'dp',
      recordedBy: 'admin-uuid-123',
      student: { fullName: 'Budi' },
      ledgerEntries: [{ txId: 'TX0001' }],
      registration: { totalPriceIdr: { toString: () => '500000' } },
    } as never);
    const detailOk = await request(app)
      .get('/api/v1/finance/payments/PY0001')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailOk.status).toBe(200);
    expect(detailOk.body.data.remainingBalanceIdr).toBe('350000');

    vi.mocked(prisma.payment.findUnique).mockResolvedValueOnce(null);
    const detailNotFound = await request(app)
      .get('/api/v1/finance/payments/PY9999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailNotFound.status).toBe(404);

    const badBody = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ registrationId: 'G0001', amountIdr: -5 });
    expect(badBody.status).toBe(400);

    txMock.registration.findUnique.mockResolvedValueOnce(null);
    const regNotFound = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        registrationId: 'G9999',
        amountIdr: 200000,
        method: 'transfer',
        paymentKind: 'dp',
      });
    expect(regNotFound.status).toBe(404);

    txMock.registration.findUnique.mockResolvedValueOnce({
      registrationId: 'G0001',
      studentId: 'S0001',
      totalPriceIdr: { toString: () => '500000' },
      student: { fullName: 'Budi' },
    });
    txMock.payment.findMany.mockResolvedValue([{ paymentId: 'PY0001' }]);
    txMock.ledger.findMany.mockResolvedValue([{ txId: 'TX0001' }]);
    txMock.payment.create.mockResolvedValue({
      paymentId: 'PY0002',
      registrationId: 'G0001',
      studentId: 'S0001',
      paidDate: new Date('2026-12-02T00:00:00.000Z'),
      amountIdr: { toString: () => '350000' },
      method: 'transfer',
      paymentKind: 'pelunasan',
      recordedBy: 'admin-uuid-123',
    });
    txMock.ledger.create.mockResolvedValue({
      txId: 'TX0002',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001 (pelunasan)',
      amountIdr: { toString: () => '350000' },
      paymentId: 'PY0002',
    });
    txMock.payment.aggregate.mockResolvedValue({
      _sum: { amountIdr: { toString: () => '500000' } },
    });

    const createRes = await request(app)
      .post('/api/v1/finance/payments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        registrationId: 'G0001',
        paidDate: '2026-12-02',
        amountIdr: 350000,
        method: 'transfer',
        paymentKind: 'pelunasan',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.payment.paymentId).toBe('PY0002');

    txMock.payment.findUnique.mockResolvedValueOnce(null);
    const deleteMissing = await request(app)
      .delete('/api/v1/finance/payments/PY9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteMissing.status).toBe(404);

    txMock.payment.findUnique.mockResolvedValueOnce({
      paymentId: 'PY0002',
      registrationId: 'G0001',
      studentId: 'S0001',
      paidDate: new Date('2026-12-02T00:00:00.000Z'),
      amountIdr: { toString: () => '350000' },
      method: 'transfer',
      paymentKind: 'pelunasan',
      recordedBy: 'admin-uuid-123',
      student: { fullName: 'Budi' },
      ledgerEntries: [{ txId: 'TX0002' }],
    });
    const deleteOk = await request(app)
      .delete('/api/v1/finance/payments/PY0002')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteOk.status).toBe(200);
  });

  it('Ledger endpoints should cover list, detail, create, update, delete, validation, 404, and 409', async () => {
    const badQuery = await request(app)
      .get('/api/v1/finance/ledger?txType=invalid')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badQuery.status).toBe(400);

    vi.mocked(prisma.ledger.count).mockResolvedValue(1);
    vi.mocked(prisma.ledger.findMany).mockResolvedValue([
      {
        txId: 'TX0011',
        txDate: new Date('2026-12-02T00:00:00.000Z'),
        txType: 'keluar',
        category: 'internet_listrik',
        description: 'Bayar WiFi Studio',
        amountIdr: { toString: () => '350000' } as never,
        paymentId: null,
      },
    ]);
    vi.mocked(prisma.ledger.aggregate)
      .mockResolvedValueOnce({ _sum: { amountIdr: { toString: () => '0' } } } as never)
      .mockResolvedValueOnce({ _sum: { amountIdr: { toString: () => '350000' } } } as never);

    const listRes = await request(app)
      .get('/api/v1/finance/ledger')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.totals.netCashflowIdr).toBe('-350000');

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'Bayar WiFi Studio',
      amountIdr: { toString: () => '350000' } as never,
      paymentId: null,
    });
    const detailOk = await request(app)
      .get('/api/v1/finance/ledger/TX0011')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailOk.status).toBe(200);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce(null);
    const detailMissing = await request(app)
      .get('/api/v1/finance/ledger/TX9999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailMissing.status).toBe(404);

    const createBad = await request(app)
      .post('/api/v1/finance/ledger')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ txType: 'keluar' });
    expect(createBad.status).toBe(400);

    vi.mocked(prisma.ledger.findMany).mockResolvedValue([{ txId: 'TX0010' }] as never);
    vi.mocked(prisma.ledger.create).mockResolvedValue({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'Bayar WiFi Studio',
      amountIdr: { toString: () => '350000' } as never,
      paymentId: null,
    });
    const createOk = await request(app)
      .post('/api/v1/finance/ledger')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        txDate: '2026-12-02',
        txType: 'keluar',
        category: 'internet_listrik',
        description: 'Bayar WiFi Studio',
        amountIdr: 350000,
      });
    expect(createOk.status).toBe(201);

    const patchBad = await request(app)
      .patch('/api/v1/finance/ledger/TX0011')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(patchBad.status).toBe(400);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce(null);
    const patchMissing = await request(app)
      .patch('/api/v1/finance/ledger/TX9999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Update' });
    expect(patchMissing.status).toBe(404);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'Bayar WiFi Studio',
      amountIdr: { toString: () => '350000' } as never,
      paymentId: null,
    });
    vi.mocked(prisma.ledger.update).mockResolvedValue({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'WiFi Updated',
      amountIdr: { toString: () => '360000' } as never,
      paymentId: null,
    });
    const patchOk = await request(app)
      .patch('/api/v1/finance/ledger/TX0011')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'WiFi Updated', amountIdr: 360000 });
    expect(patchOk.status).toBe(200);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0001',
      txDate: new Date('2026-05-17T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001',
      amountIdr: { toString: () => '150000' } as never,
      paymentId: 'PY0001',
    });
    const conflictPatch = await request(app)
      .patch('/api/v1/finance/ledger/TX0001')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Hack' });
    expect(conflictPatch.status).toBe(409);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0001',
      txDate: new Date('2026-05-17T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001',
      amountIdr: { toString: () => '150000' } as never,
      paymentId: 'PY0001',
    });
    const conflictDelete = await request(app)
      .delete('/api/v1/finance/ledger/TX0001')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(conflictDelete.status).toBe(409);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce(null);
    const deleteMissing = await request(app)
      .delete('/api/v1/finance/ledger/TX9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteMissing.status).toBe(404);

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'WiFi Updated',
      amountIdr: { toString: () => '360000' } as never,
      paymentId: null,
    });
    vi.mocked(prisma.ledger.delete).mockResolvedValue({
      txId: 'TX0011',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'keluar',
      category: 'internet_listrik',
      description: 'WiFi Updated',
      amountIdr: { toString: () => '360000' } as never,
      paymentId: null,
    });
    const deleteOk = await request(app)
      .delete('/api/v1/finance/ledger/TX0011')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteOk.status).toBe(200);
  });

  it('Refunds and Reports endpoints should cover full CRUD, validation, CSV, and print payload', async () => {
    const badRefundQuery = await request(app)
      .get('/api/v1/finance/refunds?isEligible=maybe')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badRefundQuery.status).toBe(400);

    vi.mocked(prisma.refund.count).mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    vi.mocked(prisma.refund.findMany).mockResolvedValue([
      {
        refundId: 'R001',
        registrationId: 'G0079',
        studentId: 'S0079',
        requestDate: new Date('2026-06-11T00:00:00.000Z'),
        reason: 'Pindah kota',
        hasAttendedClass: false,
        isEligible: true,
        noRefundPolicy: true,
        notes: 'Dipertimbangkan pemilik',
        student: { fullName: 'Rina' },
      } as never,
    ]);
    const listRefund = await request(app)
      .get('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRefund.status).toBe(200);

    vi.mocked(prisma.refund.findUnique).mockResolvedValueOnce({
      refundId: 'R001',
      registrationId: 'G0079',
      studentId: 'S0079',
      requestDate: new Date('2026-06-11T00:00:00.000Z'),
      reason: 'Pindah kota',
      hasAttendedClass: false,
      isEligible: true,
      noRefundPolicy: true,
      notes: 'Dipertimbangkan pemilik',
      student: { fullName: 'Rina' },
    } as never);
    const refundDetail = await request(app)
      .get('/api/v1/finance/refunds/R001')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(refundDetail.status).toBe(200);

    vi.mocked(prisma.refund.findUnique).mockResolvedValueOnce(null);
    const refundMissing = await request(app)
      .get('/api/v1/finance/refunds/R999')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(refundMissing.status).toBe(404);

    const createRefundBad = await request(app)
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ registrationId: '' });
    expect(createRefundBad.status).toBe(400);

    txMock.registration.findUnique.mockResolvedValueOnce(null);
    const createRefundRegMissing = await request(app)
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ registrationId: 'G9999', reason: 'Batal' });
    expect(createRefundRegMissing.status).toBe(404);

    txMock.registration.findUnique.mockResolvedValueOnce({
      registrationId: 'G0079',
      studentId: 'S0079',
      student: { fullName: 'Rina' },
    });
    txMock.refund.findMany.mockResolvedValue([{ refundId: 'R049' }]);
    txMock.enrollment.count.mockResolvedValue(0);
    txMock.refund.create.mockResolvedValue({
      refundId: 'R050',
      registrationId: 'G0079',
      studentId: 'S0079',
      requestDate: new Date('2026-12-02T00:00:00.000Z'),
      reason: 'Pindah kerja',
      hasAttendedClass: false,
      isEligible: true,
      noRefundPolicy: true,
      notes: 'Dipertimbangkan pemilik',
      student: { fullName: 'Rina' },
    });
    const createRefundOk = await request(app)
      .post('/api/v1/finance/refunds')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ registrationId: 'G0079', requestDate: '2026-12-02', reason: 'Pindah kerja' });
    expect(createRefundOk.status).toBe(201);

    const patchRefundBad = await request(app)
      .patch('/api/v1/finance/refunds/R050')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(patchRefundBad.status).toBe(400);

    vi.mocked(prisma.refund.findUnique).mockResolvedValueOnce(null);
    const patchRefundMissing = await request(app)
      .patch('/api/v1/finance/refunds/R999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isEligible: false });
    expect(patchRefundMissing.status).toBe(404);

    vi.mocked(prisma.refund.findUnique).mockResolvedValueOnce({ refundId: 'R050' } as never);
    vi.mocked(prisma.refund.update).mockResolvedValue({
      refundId: 'R050',
      registrationId: 'G0079',
      studentId: 'S0079',
      requestDate: new Date('2026-12-02T00:00:00.000Z'),
      reason: 'Pindah kerja',
      hasAttendedClass: false,
      isEligible: false,
      noRefundPolicy: true,
      notes: 'Ditolak karena melewati batas H-3',
      student: { fullName: 'Rina' },
    } as never);
    const patchRefundOk = await request(app)
      .patch('/api/v1/finance/refunds/R050')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isEligible: false, notes: 'Ditolak karena melewati batas H-3' });
    expect(patchRefundOk.status).toBe(200);

    const badSummary = await request(app)
      .get('/api/v1/finance/reports/summary?month=bad')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badSummary.status).toBe(400);

    const badExport = await request(app)
      .get('/api/v1/finance/reports/export?exportType=invalid')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badExport.status).toBe(400);

    const badPrint = await request(app)
      .get('/api/v1/finance/reports/print?year=26')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badPrint.status).toBe(400);

    vi.mocked(prisma.ledger.findMany).mockResolvedValue([
      {
        txId: 'TX0001',
        txDate: new Date('2026-11-10T00:00:00.000Z'),
        txType: 'masuk',
        category: 'pembayaran_siswa',
        description: 'Pembayaran G0001',
        amountIdr: { toString: () => '400000' } as never,
        paymentId: 'PY0001',
      },
    ]);
    vi.mocked(prisma.payment.findMany).mockResolvedValue([]);
    vi.mocked(prisma.refund.findMany).mockResolvedValue([]);

    const summaryRes = await request(app)
      .get('/api/v1/finance/reports/summary?month=2026-11')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totals.totalIncomeIdr).toBe('400000');

    const exportRes = await request(app)
      .get('/api/v1/finance/reports/export?month=2026-11&exportType=ledger')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-type']).toContain('text/csv');
    expect(exportRes.headers['content-disposition']).toContain('laporan-kas-2026-11.csv');

    const printRes = await request(app)
      .get('/api/v1/finance/reports/print?month=2026-11')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(printRes.status).toBe(200);
    expect(printRes.body.data.signatureBlock.approvedByLabel).toBe('Pemilik Lembaga');
  });
});
