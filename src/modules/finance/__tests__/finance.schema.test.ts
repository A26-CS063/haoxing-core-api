import { describe, it, expect } from 'vitest';
import {
  createLedgerSchema,
  createPaymentSchema,
  createRefundSchema,
  financeReportQuerySchema,
  isValidIsoDate,
  paymentQuerySchema,
  updateLedgerSchema,
  updateRefundSchema,
} from '../finance.schema.js';

describe('Finance Zod Schemas', () => {
  it('should validate ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-02')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('02-12-2026')).toBe(false);
  });

  it('should accept and normalize valid createPaymentSchema payload', () => {
    const parsed = createPaymentSchema.safeParse({
      registrationId: 'G0001',
      amountIdr: '500000',
      method: 'Transfer',
      paymentKind: 'DP',
      paidDate: '2026-11-18',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.amountIdr).toBe(500000);
      expect(parsed.data.method).toBe('transfer');
      expect(parsed.data.paymentKind).toBe('dp');
    }
  });

  it('should reject non-positive amountIdr and invalid date range', () => {
    const paymentRes = createPaymentSchema.safeParse({
      registrationId: 'G0001',
      amountIdr: 0,
      method: 'tunai',
      paymentKind: 'dp',
    });
    expect(paymentRes.success).toBe(false);

    const queryRes = paymentQuerySchema.safeParse({
      startDate: '2026-12-10',
      endDate: '2026-12-01',
    });
    expect(queryRes.success).toBe(false);
  });

  it('should validate ledger create and require at least one field on update', () => {
    const createRes = createLedgerSchema.safeParse({
      txType: 'KELUAR',
      category: 'Sewa_Studio',
      description: 'Sewa studio bulan Desember',
      amountIdr: 2500000,
    });
    expect(createRes.success).toBe(true);

    const emptyUpdate = updateLedgerSchema.safeParse({});
    expect(emptyUpdate.success).toBe(false);
  });

  it('should validate refund creation, empty refund update, and report query', () => {
    const refundOk = createRefundSchema.safeParse({
      registrationId: 'G0079',
      reason: 'Jadwal bentrok',
    });
    expect(refundOk.success).toBe(true);

    const refundUpdateEmpty = updateRefundSchema.safeParse({});
    expect(refundUpdateEmpty.success).toBe(false);

    const reportBadMonth = financeReportQuerySchema.safeParse({
      month: '2026-15',
    });
    expect(reportBadMonth.success).toBe(false);

    const reportGood = financeReportQuerySchema.safeParse({
      month: '2026-11',
      exportType: 'PAYMENTS',
    });
    expect(reportGood.success).toBe(true);
    if (reportGood.success) {
      expect(reportGood.data.exportType).toBe('payments');
    }
  });
});
