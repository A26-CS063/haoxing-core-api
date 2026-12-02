export type PaymentMethodType = 'tunai' | 'qris' | 'transfer';
export type PaymentKindType = 'dp' | 'pelunasan';
export type TransactionTypeValue = 'masuk' | 'keluar';
export type LedgerCategoryType =
  | 'pembayaran_siswa'
  | 'sewa_studio'
  | 'internet_listrik'
  | 'iklan'
  | 'gaji_pengajar'
  | 'operasional_lain';

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface LedgerResponse {
  txId: string;
  txDate: string;
  txType: TransactionTypeValue;
  category: LedgerCategoryType;
  description: string;
  amountIdr: string;
  paymentId: string | null;
}

export interface LedgerListResponse {
  transactions: LedgerResponse[];
  totals: {
    totalIncomeIdr: string;
    totalExpenseIdr: string;
    netCashflowIdr: string;
  };
  pagination: PaginationMeta;
}

export interface PaymentResponse {
  paymentId: string;
  registrationId: string;
  studentId: string;
  studentName: string | null;
  paidDate: string;
  amountIdr: string;
  method: PaymentMethodType;
  paymentKind: PaymentKindType;
  recordedBy: string | null;
  ledgerTxId: string | null;
}

export interface PaymentDetailResponse extends PaymentResponse {
  registrationTotalPriceIdr: string;
  totalPaidForRegistrationIdr: string;
  remainingBalanceIdr: string;
}

export interface PaymentListResponse {
  payments: PaymentResponse[];
  totalPaidAmountIdr: string;
  pagination: PaginationMeta;
}

export interface CreatePaymentResult {
  payment: PaymentDetailResponse;
  ledgerEntry: LedgerResponse;
}

export interface RefundResponse {
  refundId: string;
  registrationId: string;
  studentId: string;
  studentName: string | null;
  requestDate: string;
  reason: string;
  hasAttendedClass: boolean;
  isEligible: boolean;
  noRefundPolicy: boolean;
  notes: string | null;
}

export interface RefundListResponse {
  refunds: RefundResponse[];
  summary: {
    total: number;
    eligible: number;
    ineligible: number;
  };
  pagination: PaginationMeta;
}

export interface FinancePeriodFilter {
  month: string | null;
  year: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface FinanceCategoryBreakdown {
  category: LedgerCategoryType;
  incomeIdr: string;
  expenseIdr: string;
  transactionCount: number;
}

export interface FinanceMonthlyTrendItem {
  month: string;
  incomeIdr: string;
  expenseIdr: string;
  netCashflowIdr: string;
  transactionCount: number;
}

export interface PaymentAggregationSummary {
  totalPaymentsCount: number;
  totalPaymentsAmountIdr: string;
  byMethod: Record<PaymentMethodType, { count: number; amountIdr: string }>;
  byKind: Record<PaymentKindType, { count: number; amountIdr: string }>;
}

export interface RefundStatsSummary {
  totalRequests: number;
  eligibleCount: number;
  ineligibleCount: number;
}

export interface FinanceMonthlySummaryResponse {
  period: FinancePeriodFilter;
  totals: {
    totalIncomeIdr: string;
    totalExpenseIdr: string;
    netCashflowIdr: string;
    transactionCount: number;
  };
  payments: PaymentAggregationSummary;
  breakdownByCategory: FinanceCategoryBreakdown[];
  monthlyTrend: FinanceMonthlyTrendItem[];
  refundStats: RefundStatsSummary;
}

export interface FinancePrintReportPayload {
  title: string;
  institution: {
    name: string;
    address: string;
  };
  generatedAt: string;
  generatedBy: {
    userId: string;
    email: string;
    role: string;
  };
  period: FinancePeriodFilter;
  summary: FinanceMonthlySummaryResponse['totals'];
  categoryBreakdown: FinanceCategoryBreakdown[];
  paymentsBreakdown: PaymentAggregationSummary;
  refundStats: RefundStatsSummary;
  transactions: LedgerResponse[];
  signatureBlock: {
    preparedByLabel: string;
    approvedByLabel: string;
  };
}
