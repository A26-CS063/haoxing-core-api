export type AnalyticsPeriod = '3m' | '6m' | '12m';

export type AnalyticsTone = 'success' | 'primary' | 'warning' | 'neutral' | 'danger';

export interface StudentTrendPoint {
  month: string;
  label: string;
  activeStudents: number;
  newEnrollments: number;
  graduatedStudents: number;
}

export interface StudentStatusItem {
  key: 'aktif' | 'terdaftar' | 'calon' | 'selesai' | 'batal';
  label: string;
  count: number;
  tone: AnalyticsTone;
}

export interface ClassOccupancyItem {
  classId: string;
  className: string;
  programName: string;
  teacherName: string;
  enrolledCount: number;
  capacity: number;
  occupancyRate: number;
}

export interface TeacherWorkloadItem {
  teacherId: string;
  teacherName: string;
  classCount: number;
  totalStudents: number;
}

export interface AssessmentSummaryStats {
  totalAssessments: number;
  validatedByLaoshi: number;
  pendingValidation: number;
  averageScore: number;
  aiAgreementRate: number;
}

export interface AssessmentScoreBucket {
  rangeLabel: '< 60' | '60-69' | '70-79' | '80-89' | '90-100';
  count: number;
}

export interface ReviewSummaryStats {
  totalReviews: number;
  averageRating: number;
  positifCount: number;
  negatifCount: number;
  unlabeledCount: number;
}

export interface RatingDistributionItem {
  rating: 5 | 4 | 3 | 2 | 1;
  label: string;
  count: number;
}

export interface FinanceCashflowPoint {
  month: string;
  label: string;
  incomeIdr: number;
  expenseIdr: number;
  netIdr: number;
}

export interface FinanceMethodItem {
  key: 'transfer' | 'qris' | 'tunai';
  label: string;
  amountIdr: number;
  count: number;
  tone: AnalyticsTone;
}

export interface FinancePaymentKindItem {
  key: 'pelunasan' | 'dp';
  label: string;
  amountIdr: number;
  count: number;
  tone: AnalyticsTone;
}

export interface FinanceExpenseCategoryItem {
  key: 'gaji_pengajar' | 'sewa_studio' | 'iklan' | 'internet_listrik' | 'operasional_lain';
  label: string;
  amountIdr: number;
  tone: AnalyticsTone;
}

export interface FinanceRefundSummaryStats {
  totalRequests: number;
  eligibleCount: number;
  ineligibleCount: number;
  totalRefundAmountIdr: number;
}

export interface FinanceRefundTrendPoint {
  month: string;
  label: string;
  eligibleCount: number;
  ineligibleCount: number;
  totalRequests: number;
}

export interface StudentsAnalyticsData {
  studentTrends: StudentTrendPoint[];
  studentStatuses: StudentStatusItem[];
}

export interface ClassesAnalyticsData {
  classOccupancy: ClassOccupancyItem[];
  teacherWorkloads: TeacherWorkloadItem[];
}

export interface AssessmentsAnalyticsData {
  assessmentSummary: AssessmentSummaryStats;
  assessmentScoreBuckets: AssessmentScoreBucket[];
}

export interface ReviewsAnalyticsData {
  reviewSummary: ReviewSummaryStats;
  ratingDistribution: RatingDistributionItem[];
}

export interface FinanceAnalyticsData {
  financeCashflow: FinanceCashflowPoint[];
  financePaymentMethods: FinanceMethodItem[];
  financePaymentKinds: FinancePaymentKindItem[];
  financeExpenseCategories: FinanceExpenseCategoryItem[];
  financeRefundSummary: FinanceRefundSummaryStats;
  financeRefundTrends: FinanceRefundTrendPoint[];
}

export interface AnalyticsOverviewData
  extends
    StudentsAnalyticsData,
    ClassesAnalyticsData,
    AssessmentsAnalyticsData,
    ReviewsAnalyticsData,
    Partial<FinanceAnalyticsData> {
  period: AnalyticsPeriod;
  generatedAt: string;
}
