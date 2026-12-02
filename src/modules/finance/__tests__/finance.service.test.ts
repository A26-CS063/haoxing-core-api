import { describe, it, expect, vi, beforeEach } from 'vitest';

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
  },
}));

import { prisma } from '../../../config/database.js';
import { escapeCsvCell, FinanceService, FinanceServiceError } from '../finance.service.js';

describe('FinanceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should filter payments and return payment detail with remaining balance', async () => {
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
        recordedBy: 'admin-1',
        student: { fullName: 'Budi' },
        ledgerEntries: [{ txId: 'TX0001' }],
      } as never,
    ]);
    vi.mocked(prisma.payment.aggregate).mockResolvedValue({
      _sum: { amountIdr: { toString: () => '150000' } },
    } as never);

    const list = await FinanceService.getAllPayments({
      search: 'Budi',
      registrationId: 'G0001',
      studentId: 'S0001',
      method: 'tunai',
      paymentKind: 'dp',
      startDate: '2026-05-01',
      endDate: '2026-05-31',
      page: 1,
      limit: 20,
    });
    expect(list.payments).toHaveLength(1);
    expect(list.totalPaidAmountIdr).toBe('150000');

    vi.mocked(prisma.payment.findUnique).mockResolvedValue({
      paymentId: 'PY0001',
      registrationId: 'G0001',
      studentId: 'S0001',
      paidDate: new Date('2026-05-17T00:00:00.000Z'),
      amountIdr: { toString: () => '150000' },
      method: 'tunai',
      paymentKind: 'dp',
      recordedBy: 'admin-1',
      student: { fullName: 'Budi' },
      ledgerEntries: [{ txId: 'TX0001' }],
      registration: { totalPriceIdr: { toString: () => '500000' } },
    } as never);

    const detail = await FinanceService.getPaymentById('PY0001');
    expect(detail?.remainingBalanceIdr).toBe('350000');

    vi.mocked(prisma.payment.findUnique).mockResolvedValue(null);
    expect(await FinanceService.getPaymentById('PY9999')).toBeNull();
  });

  it('should create payment and paired ledger income entry inside transaction', async () => {
    txMock.registration.findUnique.mockResolvedValue({
      registrationId: 'G0001',
      studentId: 'S0001',
      totalPriceIdr: { toString: () => '750000' },
      student: { fullName: 'Siti Aminah' },
    });
    txMock.payment.findMany.mockResolvedValue([{ paymentId: 'PY1857' }]);
    txMock.ledger.findMany.mockResolvedValue([{ txId: 'TX1931' }]);
    txMock.payment.create.mockResolvedValue({
      paymentId: 'PY1858',
      registrationId: 'G0001',
      studentId: 'S0001',
      paidDate: new Date('2026-12-02T00:00:00.000Z'),
      amountIdr: { toString: () => '250000' },
      method: 'transfer',
      paymentKind: 'dp',
      recordedBy: 'admin-1',
    });
    txMock.ledger.create.mockResolvedValue({
      txId: 'TX1932',
      txDate: new Date('2026-12-02T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001 (dp)',
      amountIdr: { toString: () => '250000' },
      paymentId: 'PY1858',
    });
    txMock.payment.aggregate.mockResolvedValue({
      _sum: { amountIdr: { toString: () => '250000' } },
    });

    const result = await FinanceService.createPayment(
      {
        registrationId: 'G0001',
        paidDate: '2026-12-02',
        amountIdr: 250000,
        method: 'transfer',
        paymentKind: 'dp',
      },
      'admin-1'
    );

    expect(result.payment.paymentId).toBe('PY1858');
    expect(result.payment.ledgerTxId).toBe('TX1932');
    expect(result.payment.remainingBalanceIdr).toBe('500000');
    expect(result.ledgerEntry.txType).toBe('masuk');
    expect(result.ledgerEntry.category).toBe('pembayaran_siswa');

    txMock.payment.findUnique.mockResolvedValue(null);
    expect(await FinanceService.deletePayment('PY9999')).toBeNull();
  });

  it('should throw FinanceServiceError when registration not found or student mismatches', async () => {
    txMock.registration.findUnique.mockResolvedValue(null);
    await expect(
      FinanceService.createPayment(
        {
          registrationId: 'G9999',
          amountIdr: 100000,
          method: 'tunai',
          paymentKind: 'dp',
        },
        'admin-1'
      )
    ).rejects.toMatchObject({ statusCode: 404 });

    txMock.registration.findUnique.mockResolvedValue({
      registrationId: 'G0001',
      studentId: 'S0001',
      totalPriceIdr: { toString: () => '500000' },
      student: { fullName: 'Budi' },
    });
    await expect(
      FinanceService.createPayment(
        {
          registrationId: 'G0001',
          studentId: 'S0999',
          amountIdr: 100000,
          method: 'tunai',
          paymentKind: 'dp',
        },
        'admin-1'
      )
    ).rejects.toBeInstanceOf(FinanceServiceError);
  });

  it('should filter ledger, update manual ledger, and block editing payment-linked entries', async () => {
    vi.mocked(prisma.ledger.count).mockResolvedValue(2);
    vi.mocked(prisma.ledger.findMany).mockResolvedValue([
      {
        txId: 'TX0010',
        txDate: new Date('2026-11-10T00:00:00.000Z'),
        txType: 'keluar',
        category: 'iklan',
        description: 'Ads',
        amountIdr: { toString: () => '100000' } as never,
        paymentId: null,
      },
    ]);
    vi.mocked(prisma.ledger.aggregate)
      .mockResolvedValueOnce({ _sum: { amountIdr: { toString: () => '500000' } } } as never)
      .mockResolvedValueOnce({ _sum: { amountIdr: { toString: () => '100000' } } } as never);

    const ledgerList = await FinanceService.getAllLedgerTransactions({
      search: 'Ads',
      txType: 'keluar',
      category: 'iklan',
      month: '2026-11',
      page: 1,
      limit: 50,
    });
    expect(ledgerList.totals.netCashflowIdr).toBe('400000');

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce(null);
    expect(await FinanceService.updateLedgerTransaction('TX9999', { description: 'X' })).toBeNull();

    vi.mocked(prisma.ledger.findUnique).mockResolvedValueOnce({
      txId: 'TX0010',
      txDate: new Date('2026-11-10T00:00:00.000Z'),
      txType: 'keluar',
      category: 'iklan',
      description: 'Ads',
      amountIdr: { toString: () => '100000' } as never,
      paymentId: null,
    });
    vi.mocked(prisma.ledger.update).mockResolvedValue({
      txId: 'TX0010',
      txDate: new Date('2026-11-15T00:00:00.000Z'),
      txType: 'keluar',
      category: 'operasional_lain',
      description: 'Ads Updated',
      amountIdr: { toString: () => '125000' } as never,
      paymentId: null,
    });

    const updated = await FinanceService.updateLedgerTransaction('TX0010', {
      txDate: '2026-11-15',
      txType: 'keluar',
      category: 'operasional_lain',
      description: 'Ads Updated',
      amountIdr: 125000,
    });
    expect(updated?.amountIdr).toBe('125000');

    vi.mocked(prisma.ledger.findUnique).mockResolvedValue({
      txId: 'TX0001',
      txDate: new Date('2026-05-17T00:00:00.000Z'),
      txType: 'masuk',
      category: 'pembayaran_siswa',
      description: 'Pembayaran G0001',
      amountIdr: { toString: () => '150000' } as never,
      paymentId: 'PY0001',
    });

    await expect(
      FinanceService.updateLedgerTransaction('TX0001', { description: 'Ubah manual' })
    ).rejects.toMatchObject({ statusCode: 409 });

    await expect(FinanceService.deleteLedgerTransaction('TX0001')).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it('should filter refunds and evaluate eligibility automatically based on attendance', async () => {
    vi.mocked(prisma.refund.count).mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    vi.mocked(prisma.refund.findMany).mockResolvedValue([
      {
        refundId: 'R003',
        registrationId: 'G0006',
        studentId: 'S0006',
        requestDate: new Date('2026-06-26T00:00:00.000Z'),
        reason: 'Kendala biaya',
        hasAttendedClass: true,
        isEligible: false,
        noRefundPolicy: true,
        notes: 'Sudah ikut kelas',
        student: { fullName: 'Dewi' },
      } as never,
    ]);

    const refundList = await FinanceService.getAllRefunds({
      search: 'Kendala',
      registrationId: 'G0006',
      studentId: 'S0006',
      hasAttendedClass: 'true',
      isEligible: 'false',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      page: 1,
      limit: 50,
    });
    expect(refundList.summary).toEqual({ total: 1, eligible: 0, ineligible: 1 });

    txMock.registration.findUnique.mockResolvedValue({
      registrationId: 'G0006',
      studentId: 'S0006',
      student: { fullName: 'Dewi' },
    });
    txMock.refund.findMany.mockResolvedValue([{ refundId: 'R049' }]);
    txMock.enrollment.count.mockResolvedValue(1);
    txMock.refund.create.mockResolvedValue({
      refundId: 'R050',
      registrationId: 'G0006',
      studentId: 'S0006',
      requestDate: new Date('2026-12-02T00:00:00.000Z'),
      reason: 'Kendala biaya',
      hasAttendedClass: true,
      isEligible: false,
      noRefundPolicy: true,
      notes: 'Sudah ikut kelas: tidak dapat refund',
      student: { fullName: 'Dewi' },
    });

    const created = await FinanceService.createRefund({
      registrationId: 'G0006',
      requestDate: '2026-12-02',
      reason: 'Kendala biaya',
    });

    expect(created.refundId).toBe('R050');
    expect(created.hasAttendedClass).toBe(true);
    expect(created.isEligible).toBe(false);
  });

  it('should compute monthly summary, export CSV for both ledger and payments, and build print payload', async () => {
    vi.mocked(prisma.ledger.findMany).mockResolvedValue([
      {
        txId: 'TX0001',
        txDate: new Date('2026-11-10T00:00:00.000Z'),
        txType: 'masuk',
        category: 'pembayaran_siswa',
        description: '=CMD() Bayar, Kursus "HSK"',
        amountIdr: { toString: () => '500000' } as never,
        paymentId: 'PY0001',
      },
      {
        txId: 'TX0002',
        txDate: new Date('2026-11-12T00:00:00.000Z'),
        txType: 'keluar',
        category: 'iklan',
        description: 'Iklan Instagram',
        amountIdr: { toString: () => '150000' } as never,
        paymentId: null,
      },
    ]);
    vi.mocked(prisma.payment.findMany).mockResolvedValue([
      {
        paymentId: 'PY0001',
        registrationId: 'G0001',
        studentId: 'S0001',
        paidDate: new Date('2026-11-10T00:00:00.000Z'),
        amountIdr: { toString: () => '500000' } as never,
        method: 'qris',
        paymentKind: 'dp',
        recordedBy: 'admin-1',
        student: { fullName: 'Budi' },
      } as never,
    ]);
    vi.mocked(prisma.refund.findMany).mockResolvedValue([
      { isEligible: true } as never,
      { isEligible: false } as never,
    ]);

    const summary = await FinanceService.getMonthlySummary({ year: '2026' });
    expect(summary.totals.totalIncomeIdr).toBe('500000');
    expect(summary.totals.totalExpenseIdr).toBe('150000');
    expect(summary.totals.netCashflowIdr).toBe('350000');
    expect(summary.payments.byMethod.qris.count).toBe(1);

    const ledgerCsv = await FinanceService.exportCsv({ month: '2026-11', exportType: 'ledger' });
    expect(ledgerCsv.filename).toBe('laporan-kas-2026-11.csv');
    expect(ledgerCsv.csvContent).toContain(`"'=CMD() Bayar, Kursus ""HSK"""`);

    const paymentsCsv = await FinanceService.exportCsv({
      year: '2026',
      exportType: 'payments',
    });
    expect(paymentsCsv.filename).toBe('laporan-pembayaran-2026.csv');
    expect(paymentsCsv.csvContent).toContain('PY0001');
    expect(escapeCsvCell(null)).toBe('');

    const printPayload = await FinanceService.getPrintReport(
      { month: '2026-11' },
      { userId: 'admin-1', email: 'admin@haoxing.id', role: 'admin' }
    );
    expect(printPayload.title).toContain('Haoxing');
    expect(printPayload.transactions).toHaveLength(2);
    expect(printPayload.generatedBy.email).toBe('admin@haoxing.id');
  });
});
