import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import { CacheService } from '../../config/redis.js';
import {
  CreatePaymentResult,
  FinanceCategoryBreakdown,
  FinanceMonthlySummaryResponse,
  FinanceMonthlyTrendItem,
  FinancePeriodFilter,
  FinancePrintReportPayload,
  LedgerCategoryType,
  LedgerListResponse,
  LedgerResponse,
  PaymentDetailResponse,
  PaymentKindType,
  PaymentListResponse,
  PaymentMethodType,
  PaymentResponse,
  RefundListResponse,
  RefundResponse,
  TransactionTypeValue,
} from '../../types/finance.types.js';
import { generateSequentialCode } from '../../utils/schedule.util.js';
import {
  CreateLedgerInput,
  CreatePaymentInput,
  CreateRefundInput,
  FinanceReportQueryInput,
  LEDGER_CATEGORIES,
  LedgerQueryInput,
  PaymentQueryInput,
  RefundQueryInput,
  UpdateLedgerInput,
  UpdateRefundInput,
} from './finance.schema.js';

export class FinanceServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'FinanceServiceError';
  }
}

const FINANCE_REPORT_CACHE_NS = 'finance_reports';
const FINANCE_REPORT_CACHE_TTL_SECONDS = 120;

interface DecimalLike {
  toString(): string;
}

interface PaymentRow {
  paymentId: string;
  registrationId: string;
  studentId: string;
  paidDate: Date;
  amountIdr: DecimalLike;
  method: string;
  paymentKind: string;
  recordedBy: string | null;
  student?: { fullName: string } | null;
  ledgerEntries?: Array<{ txId: string }>;
}

interface LedgerRow {
  txId: string;
  txDate: Date;
  txType: string;
  category: string;
  description: string;
  amountIdr: DecimalLike;
  paymentId: string | null;
}

interface RefundRow {
  refundId: string;
  registrationId: string;
  studentId: string;
  requestDate: Date;
  reason: string;
  hasAttendedClass: boolean;
  isEligible: boolean;
  noRefundPolicy: boolean;
  notes: string | null;
  student?: { fullName: string } | null;
}

function formatDateIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseUtcDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function toNumberAmount(value: DecimalLike | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }
  const num = typeof value === 'number' ? value : Number(value.toString());
  return Number.isFinite(num) ? num : 0;
}

function formatAmountString(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function buildDateRangeFilter(params: {
  month?: string;
  year?: string;
  startDate?: string;
  endDate?: string;
}): Prisma.DateTimeFilter | undefined {
  if (params.startDate || params.endDate) {
    const filter: Prisma.DateTimeFilter = {};
    if (params.startDate) {
      filter.gte = new Date(`${params.startDate}T00:00:00.000Z`);
    }
    if (params.endDate) {
      filter.lte = new Date(`${params.endDate}T23:59:59.999Z`);
    }
    return filter;
  }

  if (params.month) {
    const [yearStr, monthStr] = params.month.split('-');
    const year = Number.parseInt(yearStr, 10);
    const month = Number.parseInt(monthStr, 10);
    return {
      gte: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
      lte: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
    };
  }

  if (params.year) {
    const year = Number.parseInt(params.year, 10);
    return {
      gte: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
      lte: new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)),
    };
  }

  return undefined;
}

function buildPeriodMetadata(params: {
  month?: string;
  year?: string;
  startDate?: string;
  endDate?: string;
}): FinancePeriodFilter {
  return {
    month: params.month ?? null,
    year: params.year ?? null,
    startDate: params.startDate ?? null,
    endDate: params.endDate ?? null,
  };
}

function mapPayment(row: PaymentRow): PaymentResponse {
  return {
    paymentId: row.paymentId,
    registrationId: row.registrationId,
    studentId: row.studentId,
    studentName: row.student?.fullName ?? null,
    paidDate: formatDateIso(row.paidDate),
    amountIdr: formatAmountString(toNumberAmount(row.amountIdr)),
    method: row.method as PaymentMethodType,
    paymentKind: row.paymentKind as PaymentKindType,
    recordedBy: row.recordedBy,
    ledgerTxId:
      row.ledgerEntries && row.ledgerEntries.length > 0 ? row.ledgerEntries[0].txId : null,
  };
}

function mapLedger(row: LedgerRow): LedgerResponse {
  return {
    txId: row.txId,
    txDate: formatDateIso(row.txDate),
    txType: row.txType as TransactionTypeValue,
    category: row.category as LedgerCategoryType,
    description: row.description,
    amountIdr: formatAmountString(toNumberAmount(row.amountIdr)),
    paymentId: row.paymentId,
  };
}

function mapRefund(row: RefundRow): RefundResponse {
  return {
    refundId: row.refundId,
    registrationId: row.registrationId,
    studentId: row.studentId,
    studentName: row.student?.fullName ?? null,
    requestDate: formatDateIso(row.requestDate),
    reason: row.reason,
    hasAttendedClass: row.hasAttendedClass,
    isEligible: row.isEligible,
    noRefundPolicy: row.noRefundPolicy,
    notes: row.notes,
  };
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);
  // Mitigate spreadsheet formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export class FinanceService {
  // ==========================================
  // PAYMENTS
  // ==========================================

  static async getAllPayments(query: PaymentQueryInput): Promise<PaymentListResponse> {
    const where: Prisma.PaymentWhereInput = {};

    if (query.search) {
      where.OR = [
        { paymentId: { contains: query.search, mode: 'insensitive' } },
        { registrationId: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { student: { fullName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    if (query.registrationId) {
      where.registrationId = query.registrationId;
    }

    if (query.studentId) {
      where.studentId = query.studentId;
    }

    if (query.method) {
      where.method = query.method;
    }

    if (query.paymentKind) {
      where.paymentKind = query.paymentKind;
    }

    const dateFilter = buildDateRangeFilter(query);
    if (dateFilter) {
      where.paidDate = dateFilter;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, rows, sumAggregate] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ paidDate: 'desc' }, { paymentId: 'desc' }],
        include: {
          student: { select: { fullName: true } },
          ledgerEntries: { select: { txId: true }, take: 1 },
        },
      }),
      prisma.payment.aggregate({
        where,
        _sum: { amountIdr: true },
      }),
    ]);

    return {
      payments: rows.map((row) => mapPayment(row)),
      totalPaidAmountIdr: formatAmountString(toNumberAmount(sumAggregate._sum.amountIdr)),
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getPaymentById(paymentId: string): Promise<PaymentDetailResponse | null> {
    const payment = await prisma.payment.findUnique({
      where: { paymentId },
      include: {
        student: { select: { fullName: true } },
        ledgerEntries: { select: { txId: true }, take: 1 },
        registration: { select: { totalPriceIdr: true } },
      },
    });

    if (!payment) {
      return null;
    }

    const paidAggregate = await prisma.payment.aggregate({
      where: { registrationId: payment.registrationId },
      _sum: { amountIdr: true },
    });

    const totalPrice = toNumberAmount(payment.registration.totalPriceIdr);
    const totalPaid = toNumberAmount(paidAggregate._sum.amountIdr);

    return {
      ...mapPayment(payment),
      registrationTotalPriceIdr: formatAmountString(totalPrice),
      totalPaidForRegistrationIdr: formatAmountString(totalPaid),
      remainingBalanceIdr: formatAmountString(Math.max(0, totalPrice - totalPaid)),
    };
  }

  static async createPayment(
    input: CreatePaymentInput,
    adminUserId: string
  ): Promise<CreatePaymentResult> {
    const result = await prisma.$transaction(async (tx) => {
      const registration = await tx.registration.findUnique({
        where: { registrationId: input.registrationId },
        include: {
          student: { select: { fullName: true } },
        },
      });

      if (!registration) {
        throw new FinanceServiceError(404, 'Data registrasi siswa tidak ditemukan');
      }

      if (input.studentId && input.studentId !== registration.studentId) {
        throw new FinanceServiceError(400, 'ID siswa tidak sesuai dengan data registrasi');
      }

      const [existingPayments, existingLedgers] = await Promise.all([
        tx.payment.findMany({ select: { paymentId: true } }),
        tx.ledger.findMany({ select: { txId: true } }),
      ]);

      const paymentId = generateSequentialCode(
        existingPayments.map((p) => p.paymentId),
        'PY',
        4
      );
      const txId = generateSequentialCode(
        existingLedgers.map((l) => l.txId),
        'TX',
        4
      );

      const paidDate = input.paidDate ? parseUtcDate(input.paidDate) : new Date();
      const description =
        input.description ?? `Pembayaran ${registration.registrationId} (${input.paymentKind})`;

      const createdPayment = await tx.payment.create({
        data: {
          paymentId,
          registrationId: registration.registrationId,
          studentId: registration.studentId,
          paidDate,
          amountIdr: input.amountIdr,
          method: input.method,
          paymentKind: input.paymentKind,
          recordedBy: adminUserId,
        },
      });

      const createdLedger = await tx.ledger.create({
        data: {
          txId,
          txDate: paidDate,
          txType: 'masuk',
          category: 'pembayaran_siswa',
          description,
          amountIdr: input.amountIdr,
          paymentId: createdPayment.paymentId,
        },
      });

      const paidAggregate = await tx.payment.aggregate({
        where: { registrationId: registration.registrationId },
        _sum: { amountIdr: true },
      });

      const totalPrice = toNumberAmount(registration.totalPriceIdr);
      const totalPaid = toNumberAmount(paidAggregate._sum.amountIdr);

      const paymentDetail: PaymentDetailResponse = {
        ...mapPayment({
          ...createdPayment,
          student: registration.student,
          ledgerEntries: [{ txId: createdLedger.txId }],
        }),
        registrationTotalPriceIdr: formatAmountString(totalPrice),
        totalPaidForRegistrationIdr: formatAmountString(totalPaid),
        remainingBalanceIdr: formatAmountString(Math.max(0, totalPrice - totalPaid)),
      };

      return {
        payment: paymentDetail,
        ledgerEntry: mapLedger(createdLedger),
      };
    });

    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return result;
  }

  static async deletePayment(paymentId: string): Promise<PaymentResponse | null> {
    const deleted = await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { paymentId },
        include: {
          student: { select: { fullName: true } },
          ledgerEntries: { select: { txId: true }, take: 1 },
        },
      });

      if (!existing) {
        return null;
      }

      await tx.ledger.deleteMany({
        where: { paymentId },
      });

      await tx.payment.delete({
        where: { paymentId },
      });

      return mapPayment(existing);
    });

    if (deleted) {
      await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    }

    return deleted;
  }

  // ==========================================
  // LEDGER (CASHBOOK)
  // ==========================================

  private static buildLedgerWhere(query: {
    search?: string;
    txType?: TransactionTypeValue;
    category?: LedgerCategoryType;
    month?: string;
    year?: string;
    startDate?: string;
    endDate?: string;
  }): Prisma.LedgerWhereInput {
    const where: Prisma.LedgerWhereInput = {};

    if (query.search) {
      where.OR = [
        { txId: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { paymentId: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.txType) {
      where.txType = query.txType;
    }

    if (query.category) {
      where.category = query.category;
    }

    const dateFilter = buildDateRangeFilter(query);
    if (dateFilter) {
      where.txDate = dateFilter;
    }

    return where;
  }

  static async getAllLedgerTransactions(query: LedgerQueryInput): Promise<LedgerListResponse> {
    const where = FinanceService.buildLedgerWhere(query);
    const skip = (query.page - 1) * query.limit;

    const [total, rows, incomeAgg, expenseAgg] = await Promise.all([
      prisma.ledger.count({ where }),
      prisma.ledger.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ txDate: 'desc' }, { txId: 'desc' }],
      }),
      prisma.ledger.aggregate({
        where: { ...where, txType: 'masuk' },
        _sum: { amountIdr: true },
      }),
      prisma.ledger.aggregate({
        where: { ...where, txType: 'keluar' },
        _sum: { amountIdr: true },
      }),
    ]);

    const totalIncome = toNumberAmount(incomeAgg._sum.amountIdr);
    const totalExpense = toNumberAmount(expenseAgg._sum.amountIdr);

    return {
      transactions: rows.map((row) => mapLedger(row)),
      totals: {
        totalIncomeIdr: formatAmountString(totalIncome),
        totalExpenseIdr: formatAmountString(totalExpense),
        netCashflowIdr: formatAmountString(totalIncome - totalExpense),
      },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getLedgerById(txId: string): Promise<LedgerResponse | null> {
    const row = await prisma.ledger.findUnique({ where: { txId } });
    return row ? mapLedger(row) : null;
  }

  static async createLedgerTransaction(input: CreateLedgerInput): Promise<LedgerResponse> {
    const existing = await prisma.ledger.findMany({ select: { txId: true } });
    const txId = generateSequentialCode(
      existing.map((item) => item.txId),
      'TX',
      4
    );

    const created = await prisma.ledger.create({
      data: {
        txId,
        txDate: input.txDate ? parseUtcDate(input.txDate) : new Date(),
        txType: input.txType,
        category: input.category,
        description: input.description,
        amountIdr: input.amountIdr,
        paymentId: null,
      },
    });

    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return mapLedger(created);
  }

  static async updateLedgerTransaction(
    txId: string,
    input: UpdateLedgerInput
  ): Promise<LedgerResponse | null> {
    const existing = await prisma.ledger.findUnique({ where: { txId } });
    if (!existing) {
      return null;
    }

    if (existing.paymentId !== null) {
      throw new FinanceServiceError(
        409,
        'Transaksi kas yang berasal dari pembayaran siswa tidak dapat diubah manual'
      );
    }

    const updated = await prisma.ledger.update({
      where: { txId },
      data: {
        ...(input.txDate !== undefined ? { txDate: parseUtcDate(input.txDate) } : {}),
        ...(input.txType !== undefined ? { txType: input.txType } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.amountIdr !== undefined ? { amountIdr: input.amountIdr } : {}),
      },
    });

    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return mapLedger(updated);
  }

  static async deleteLedgerTransaction(txId: string): Promise<LedgerResponse | null> {
    const existing = await prisma.ledger.findUnique({ where: { txId } });
    if (!existing) {
      return null;
    }

    if (existing.paymentId !== null) {
      throw new FinanceServiceError(
        409,
        'Transaksi kas yang terhubung ke pembayaran siswa harus dihapus melalui endpoint pembayaran'
      );
    }

    const deleted = await prisma.ledger.delete({ where: { txId } });
    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return mapLedger(deleted);
  }

  // ==========================================
  // REFUNDS
  // ==========================================

  static async getAllRefunds(query: RefundQueryInput): Promise<RefundListResponse> {
    const where: Prisma.RefundWhereInput = {};

    if (query.search) {
      where.OR = [
        { refundId: { contains: query.search, mode: 'insensitive' } },
        { registrationId: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { reason: { contains: query.search, mode: 'insensitive' } },
        { student: { fullName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    if (query.registrationId) {
      where.registrationId = query.registrationId;
    }

    if (query.studentId) {
      where.studentId = query.studentId;
    }

    if (query.hasAttendedClass !== undefined) {
      where.hasAttendedClass = query.hasAttendedClass === 'true';
    }

    if (query.isEligible !== undefined) {
      where.isEligible = query.isEligible === 'true';
    }

    const dateFilter = buildDateRangeFilter(query);
    if (dateFilter) {
      where.requestDate = dateFilter;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, eligibleCount, rows] = await Promise.all([
      prisma.refund.count({ where }),
      prisma.refund.count({ where: { ...where, isEligible: true } }),
      prisma.refund.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ requestDate: 'desc' }, { refundId: 'desc' }],
        include: {
          student: { select: { fullName: true } },
        },
      }),
    ]);

    return {
      refunds: rows.map((row) => mapRefund(row)),
      summary: {
        total,
        eligible: eligibleCount,
        ineligible: total - eligibleCount,
      },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getRefundById(refundId: string): Promise<RefundResponse | null> {
    const refund = await prisma.refund.findUnique({
      where: { refundId },
      include: {
        student: { select: { fullName: true } },
      },
    });
    return refund ? mapRefund(refund) : null;
  }

  static async createRefund(input: CreateRefundInput): Promise<RefundResponse> {
    const createdRefund = await prisma.$transaction(async (tx) => {
      const registration = await tx.registration.findUnique({
        where: { registrationId: input.registrationId },
        include: {
          student: { select: { fullName: true } },
        },
      });

      if (!registration) {
        throw new FinanceServiceError(404, 'Data registrasi siswa tidak ditemukan');
      }

      if (input.studentId && input.studentId !== registration.studentId) {
        throw new FinanceServiceError(400, 'ID siswa tidak sesuai dengan data registrasi');
      }

      const [existingRefunds, enrollmentCount] = await Promise.all([
        tx.refund.findMany({ select: { refundId: true } }),
        input.hasAttendedClass === undefined
          ? tx.enrollment.count({ where: { registrationId: registration.registrationId } })
          : Promise.resolve(0),
      ]);

      const hasAttendedClass =
        input.hasAttendedClass !== undefined ? input.hasAttendedClass : enrollmentCount > 0;
      const isEligible = !hasAttendedClass;
      const defaultNotes = hasAttendedClass
        ? 'Sudah ikut kelas: tidak dapat refund'
        : 'Dipertimbangkan pemilik';

      const refundId = generateSequentialCode(
        existingRefunds.map((r) => r.refundId),
        'R',
        3
      );

      const created = await tx.refund.create({
        data: {
          refundId,
          registrationId: registration.registrationId,
          studentId: registration.studentId,
          requestDate: input.requestDate ? parseUtcDate(input.requestDate) : new Date(),
          reason: input.reason,
          hasAttendedClass,
          isEligible,
          noRefundPolicy: true,
          notes: input.notes !== undefined ? input.notes : defaultNotes,
        },
        include: {
          student: { select: { fullName: true } },
        },
      });

      return mapRefund(created);
    });

    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return createdRefund;
  }

  static async updateRefund(
    refundId: string,
    input: UpdateRefundInput
  ): Promise<RefundResponse | null> {
    const existing = await prisma.refund.findUnique({ where: { refundId } });
    if (!existing) {
      return null;
    }

    const updated = await prisma.refund.update({
      where: { refundId },
      data: {
        ...(input.hasAttendedClass !== undefined
          ? { hasAttendedClass: input.hasAttendedClass }
          : {}),
        ...(input.isEligible !== undefined ? { isEligible: input.isEligible } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      include: {
        student: { select: { fullName: true } },
      },
    });

    await CacheService.bumpVersion(FINANCE_REPORT_CACHE_NS);
    return mapRefund(updated);
  }

  // ==========================================
  // REPORTS, CSV EXPORT & PRINT PAYLOAD
  // ==========================================

  private static async computeSummaryData(query: FinanceReportQueryInput): Promise<{
    summary: FinanceMonthlySummaryResponse;
    transactions: LedgerResponse[];
  }> {
    const version = await CacheService.getVersion(FINANCE_REPORT_CACHE_NS);
    const cacheKey = `finance:summary:v${version}:m=${query.month ?? ''}:y=${query.year ?? ''}:sd=${query.startDate ?? ''}:ed=${query.endDate ?? ''}`;
    const cached = await CacheService.get<{
      summary: FinanceMonthlySummaryResponse;
      transactions: LedgerResponse[];
    }>(cacheKey);
    if (cached !== null) {
      return cached;
    }

    const ledgerWhere = FinanceService.buildLedgerWhere(query);
    const dateFilter = buildDateRangeFilter(query);

    const paymentWhere: Prisma.PaymentWhereInput = dateFilter ? { paidDate: dateFilter } : {};
    const refundWhere: Prisma.RefundWhereInput = dateFilter ? { requestDate: dateFilter } : {};

    const [ledgerRows, paymentRows, refundRows] = await Promise.all([
      prisma.ledger.findMany({
        where: ledgerWhere,
        orderBy: [{ txDate: 'asc' }, { txId: 'asc' }],
      }),
      prisma.payment.findMany({
        where: paymentWhere,
      }),
      prisma.refund.findMany({
        where: refundWhere,
        select: { isEligible: true },
      }),
    ]);

    let totalIncome = 0;
    let totalExpense = 0;

    const categoryMap = new Map<
      LedgerCategoryType,
      { income: number; expense: number; count: number }
    >();
    for (const category of LEDGER_CATEGORIES) {
      categoryMap.set(category, { income: 0, expense: 0, count: 0 });
    }

    const trendMap = new Map<string, { income: number; expense: number; count: number }>();

    for (const row of ledgerRows) {
      const amount = toNumberAmount(row.amountIdr);
      const categoryKey = row.category as LedgerCategoryType;
      const catBucket = categoryMap.get(categoryKey) ?? { income: 0, expense: 0, count: 0 };
      catBucket.count += 1;

      const monthKey = formatDateIso(row.txDate).slice(0, 7);
      const trendBucket = trendMap.get(monthKey) ?? { income: 0, expense: 0, count: 0 };
      trendBucket.count += 1;

      if (row.txType === 'masuk') {
        totalIncome += amount;
        catBucket.income += amount;
        trendBucket.income += amount;
      } else {
        totalExpense += amount;
        catBucket.expense += amount;
        trendBucket.expense += amount;
      }

      categoryMap.set(categoryKey, catBucket);
      trendMap.set(monthKey, trendBucket);
    }

    const breakdownByCategory: FinanceCategoryBreakdown[] = LEDGER_CATEGORIES.map((category) => {
      const bucket = categoryMap.get(category) ?? { income: 0, expense: 0, count: 0 };
      return {
        category,
        incomeIdr: formatAmountString(bucket.income),
        expenseIdr: formatAmountString(bucket.expense),
        transactionCount: bucket.count,
      };
    });

    const monthlyTrend: FinanceMonthlyTrendItem[] = Array.from(trendMap.entries())
      .sort(([monthA], [monthB]) => monthA.localeCompare(monthB))
      .map(([month, bucket]) => ({
        month,
        incomeIdr: formatAmountString(bucket.income),
        expenseIdr: formatAmountString(bucket.expense),
        netCashflowIdr: formatAmountString(bucket.income - bucket.expense),
        transactionCount: bucket.count,
      }));

    const byMethod: Record<PaymentMethodType, { count: number; amount: number }> = {
      tunai: { count: 0, amount: 0 },
      qris: { count: 0, amount: 0 },
      transfer: { count: 0, amount: 0 },
    };
    const byKind: Record<PaymentKindType, { count: number; amount: number }> = {
      dp: { count: 0, amount: 0 },
      pelunasan: { count: 0, amount: 0 },
    };

    let totalPaymentsAmount = 0;
    for (const payment of paymentRows) {
      const amount = toNumberAmount(payment.amountIdr);
      totalPaymentsAmount += amount;

      const methodKey = payment.method as PaymentMethodType;
      if (byMethod[methodKey]) {
        byMethod[methodKey].count += 1;
        byMethod[methodKey].amount += amount;
      }

      const kindKey = payment.paymentKind as PaymentKindType;
      if (byKind[kindKey]) {
        byKind[kindKey].count += 1;
        byKind[kindKey].amount += amount;
      }
    }

    const eligibleCount = refundRows.filter((item) => item.isEligible).length;

    const summary: FinanceMonthlySummaryResponse = {
      period: buildPeriodMetadata(query),
      totals: {
        totalIncomeIdr: formatAmountString(totalIncome),
        totalExpenseIdr: formatAmountString(totalExpense),
        netCashflowIdr: formatAmountString(totalIncome - totalExpense),
        transactionCount: ledgerRows.length,
      },
      payments: {
        totalPaymentsCount: paymentRows.length,
        totalPaymentsAmountIdr: formatAmountString(totalPaymentsAmount),
        byMethod: {
          tunai: {
            count: byMethod.tunai.count,
            amountIdr: formatAmountString(byMethod.tunai.amount),
          },
          qris: {
            count: byMethod.qris.count,
            amountIdr: formatAmountString(byMethod.qris.amount),
          },
          transfer: {
            count: byMethod.transfer.count,
            amountIdr: formatAmountString(byMethod.transfer.amount),
          },
        },
        byKind: {
          dp: { count: byKind.dp.count, amountIdr: formatAmountString(byKind.dp.amount) },
          pelunasan: {
            count: byKind.pelunasan.count,
            amountIdr: formatAmountString(byKind.pelunasan.amount),
          },
        },
      },
      breakdownByCategory,
      monthlyTrend,
      refundStats: {
        totalRequests: refundRows.length,
        eligibleCount,
        ineligibleCount: refundRows.length - eligibleCount,
      },
    };

    const result = {
      summary,
      transactions: ledgerRows.map((row) => mapLedger(row)),
    };

    await CacheService.set(cacheKey, result, FINANCE_REPORT_CACHE_TTL_SECONDS);
    return result;
  }

  static async getMonthlySummary(
    query: FinanceReportQueryInput
  ): Promise<FinanceMonthlySummaryResponse> {
    const { summary } = await FinanceService.computeSummaryData(query);
    return summary;
  }

  static async exportCsv(
    query: FinanceReportQueryInput
  ): Promise<{ filename: string; csvContent: string }> {
    const exportType = query.exportType ?? 'ledger';
    const suffix = query.month ?? query.year ?? 'all';
    const dateFilter = buildDateRangeFilter(query);

    if (exportType === 'payments') {
      const payments = await prisma.payment.findMany({
        where: dateFilter ? { paidDate: dateFilter } : {},
        orderBy: [{ paidDate: 'asc' }, { paymentId: 'asc' }],
        include: {
          student: { select: { fullName: true } },
        },
      });

      const header = [
        'payment_id',
        'registration_id',
        'student_id',
        'student_name',
        'paid_date',
        'amount_idr',
        'method',
        'payment_kind',
      ].join(',');

      const lines = payments.map((p) =>
        [
          escapeCsvCell(p.paymentId),
          escapeCsvCell(p.registrationId),
          escapeCsvCell(p.studentId),
          escapeCsvCell(p.student?.fullName ?? ''),
          escapeCsvCell(formatDateIso(p.paidDate)),
          escapeCsvCell(formatAmountString(toNumberAmount(p.amountIdr))),
          escapeCsvCell(p.method),
          escapeCsvCell(p.paymentKind),
        ].join(',')
      );

      return {
        filename: `laporan-pembayaran-${suffix}.csv`,
        csvContent: [header, ...lines].join('\n'),
      };
    }

    const ledgerWhere = FinanceService.buildLedgerWhere(query);
    const transactions = await prisma.ledger.findMany({
      where: ledgerWhere,
      orderBy: [{ txDate: 'asc' }, { txId: 'asc' }],
    });

    const header = [
      'tx_id',
      'tx_date',
      'tx_type',
      'category',
      'description',
      'amount_idr',
      'payment_id',
    ].join(',');

    const lines = transactions.map((row) =>
      [
        escapeCsvCell(row.txId),
        escapeCsvCell(formatDateIso(row.txDate)),
        escapeCsvCell(row.txType),
        escapeCsvCell(row.category),
        escapeCsvCell(row.description),
        escapeCsvCell(formatAmountString(toNumberAmount(row.amountIdr))),
        escapeCsvCell(row.paymentId ?? ''),
      ].join(',')
    );

    return {
      filename: `laporan-kas-${suffix}.csv`,
      csvContent: [header, ...lines].join('\n'),
    };
  }

  static async getPrintReport(
    query: FinanceReportQueryInput,
    user: { userId: string; email: string; role: string }
  ): Promise<FinancePrintReportPayload> {
    const { summary, transactions } = await FinanceService.computeSummaryData(query);

    return {
      title: 'Laporan Keuangan Haoxing Mandarin Center',
      institution: {
        name: 'Haoxing Mandarin Center',
        address: 'Jl. Anyelir No. 12, Tulungrejo, Pare, Kediri',
      },
      generatedAt: new Date().toISOString(),
      generatedBy: {
        userId: user.userId,
        email: user.email,
        role: user.role,
      },
      period: summary.period,
      summary: summary.totals,
      categoryBreakdown: summary.breakdownByCategory,
      paymentsBreakdown: summary.payments,
      refundStats: summary.refundStats,
      transactions,
      signatureBlock: {
        preparedByLabel: 'Admin Keuangan',
        approvedByLabel: 'Pemilik Lembaga',
      },
    };
  }
}
