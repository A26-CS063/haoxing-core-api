import { prisma } from '../../config/database.js';
import {
  AnalyticsOverviewData,
  AnalyticsPeriod,
  AnalyticsTone,
  AssessmentScoreBucket,
  AssessmentsAnalyticsData,
  ClassesAnalyticsData,
  FinanceAnalyticsData,
  FinanceExpenseCategoryItem,
  FinanceMethodItem,
  FinancePaymentKindItem,
  RatingDistributionItem,
  ReviewsAnalyticsData,
  StudentsAnalyticsData,
} from '../../types/analytics.types.js';
import { UserRole } from '../../types/auth.types.js';
import { AnalyticsQueryInput } from './analytics.schema.js';

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const MONTH_LABELS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

interface MonthBucket {
  month: string;
  label: string;
  startUtc: Date;
  endUtc: Date;
}

interface DateWindow {
  period: AnalyticsPeriod;
  rangeStartUtc: Date;
  rangeEndUtc: Date;
  buckets: MonthBucket[];
}

function toJakartaMonthKey(date: Date): string {
  const shifted = new Date(date.getTime() + JAKARTA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function buildMonthBucket(year: number, monthIndex0: number): MonthBucket {
  const monthStr = String(monthIndex0 + 1).padStart(2, '0');
  const startUtc = new Date(Date.UTC(year, monthIndex0, 1, 0, 0, 0, 0) - JAKARTA_OFFSET_MS);
  const endUtc = new Date(Date.UTC(year, monthIndex0 + 1, 0, 23, 59, 59, 999) - JAKARTA_OFFSET_MS);
  return {
    month: `${year}-${monthStr}`,
    label: MONTH_LABELS_ID[monthIndex0],
    startUtc,
    endUtc,
  };
}

function resolveDateWindow(query: AnalyticsQueryInput, now = new Date()): DateWindow {
  const periodMonthsMap: Record<AnalyticsPeriod, number> = {
    '3m': 3,
    '6m': 6,
    '12m': 12,
  };
  const monthCount = periodMonthsMap[query.period];

  const shiftedNow = new Date(now.getTime() + JAKARTA_OFFSET_MS);
  const defaultEndYear = shiftedNow.getUTCFullYear();
  const defaultEndMonth0 = shiftedNow.getUTCMonth();

  let startYear: number;
  let startMonth0: number;
  let endYear: number;
  let endMonth0: number;

  if (query.endDate) {
    const [y, m] = query.endDate.split('-').map(Number);
    endYear = y;
    endMonth0 = m - 1;
  } else {
    endYear = defaultEndYear;
    endMonth0 = defaultEndMonth0;
  }

  if (query.startDate) {
    const [y, m] = query.startDate.split('-').map(Number);
    startYear = y;
    startMonth0 = m - 1;
  } else {
    const startCursor = new Date(Date.UTC(endYear, endMonth0 - (monthCount - 1), 1));
    startYear = startCursor.getUTCFullYear();
    startMonth0 = startCursor.getUTCMonth();
  }

  const buckets: MonthBucket[] = [];
  let cursorYear = startYear;
  let cursorMonth0 = startMonth0;
  while (cursorYear < endYear || (cursorYear === endYear && cursorMonth0 <= endMonth0)) {
    buckets.push(buildMonthBucket(cursorYear, cursorMonth0));
    cursorMonth0 += 1;
    if (cursorMonth0 > 11) {
      cursorMonth0 = 0;
      cursorYear += 1;
    }
    if (buckets.length >= 36) {
      break;
    }
  }

  const rangeStartUtc = query.startDate
    ? new Date(
        Date.UTC(
          Number(query.startDate.slice(0, 4)),
          Number(query.startDate.slice(5, 7)) - 1,
          Number(query.startDate.slice(8, 10)),
          0,
          0,
          0,
          0
        ) - JAKARTA_OFFSET_MS
      )
    : buckets[0].startUtc;

  const rangeEndUtc = query.endDate
    ? new Date(
        Date.UTC(
          Number(query.endDate.slice(0, 4)),
          Number(query.endDate.slice(5, 7)) - 1,
          Number(query.endDate.slice(8, 10)),
          23,
          59,
          59,
          999
        ) - JAKARTA_OFFSET_MS
      )
    : buckets[buckets.length - 1].endUtc;

  return {
    period: query.period,
    rangeStartUtc,
    rangeEndUtc,
    buckets,
  };
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (value && typeof value === 'object' && 'toString' in value) {
    const parsed = Number((value as { toString: () => string }).toString());
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export class AnalyticsService {
  static async getStudentsAnalytics(query: AnalyticsQueryInput): Promise<StudentsAnalyticsData> {
    const window = resolveDateWindow(query);

    const [activeStudentsRows, enrollmentRows, graduationRows, statusGroups] = await Promise.all([
      prisma.student.findMany({
        where: {
          isArchived: false,
          status: 'aktif',
          registeredAt: { lte: window.rangeEndUtc },
        },
        select: { registeredAt: true },
      }),
      prisma.enrollment.findMany({
        where: {
          enrolledAt: {
            gte: window.rangeStartUtc,
            lte: window.rangeEndUtc,
          },
          registration: {
            status: { not: 'batal' },
          },
        },
        select: { enrolledAt: true },
      }),
      prisma.statusHistory.findMany({
        where: {
          newStatus: 'selesai',
          changedAt: {
            gte: window.rangeStartUtc,
            lte: window.rangeEndUtc,
          },
        },
        select: { changedAt: true },
      }),
      prisma.student.groupBy({
        by: ['status'],
        where: { isArchived: false },
        _count: { status: true },
      }),
    ]);

    const enrollmentCounts = new Map<string, number>();
    for (const row of enrollmentRows) {
      const key = toJakartaMonthKey(row.enrolledAt);
      enrollmentCounts.set(key, (enrollmentCounts.get(key) ?? 0) + 1);
    }

    const graduationCounts = new Map<string, number>();
    for (const row of graduationRows) {
      const key = toJakartaMonthKey(row.changedAt);
      graduationCounts.set(key, (graduationCounts.get(key) ?? 0) + 1);
    }

    const studentTrends = window.buckets.map((bucket) => {
      const activeStudents = activeStudentsRows.filter(
        (s) => s.registeredAt.getTime() <= bucket.endUtc.getTime()
      ).length;

      return {
        month: bucket.month,
        label: bucket.label,
        activeStudents,
        newEnrollments: enrollmentCounts.get(bucket.month) ?? 0,
        graduatedStudents: graduationCounts.get(bucket.month) ?? 0,
      };
    });

    const statusConfig: Array<{
      key: 'aktif' | 'terdaftar' | 'calon' | 'selesai' | 'batal';
      label: string;
      tone: AnalyticsTone;
    }> = [
      { key: 'aktif', label: 'Aktif', tone: 'success' },
      { key: 'terdaftar', label: 'Terdaftar', tone: 'primary' },
      { key: 'calon', label: 'Calon Siswa', tone: 'warning' },
      { key: 'selesai', label: 'Lulus / Selesai', tone: 'neutral' },
      { key: 'batal', label: 'Batal', tone: 'danger' },
    ];

    const countByStatus = new Map<string, number>();
    for (const group of statusGroups) {
      countByStatus.set(group.status, group._count.status);
    }

    const studentStatuses = statusConfig.map((item) => ({
      key: item.key,
      label: item.label,
      count: countByStatus.get(item.key) ?? 0,
      tone: item.tone,
    }));

    return { studentTrends, studentStatuses };
  }

  static async getClassesAnalytics(): Promise<ClassesAnalyticsData> {
    const classes = await prisma.classSchedule.findMany({
      where: {
        program: { isActive: true },
      },
      include: {
        program: { select: { programName: true } },
        teacher: { select: { teacherId: true, name: true } },
        enrollments: {
          where: {
            registration: { status: { not: 'batal' } },
          },
          select: { enrollmentId: true },
        },
      },
    });

    const occupancyAll = classes.map((cls) => {
      const enrolledCount = cls.enrollments.length;
      const capacity = cls.quotaMax;
      const occupancyRate = capacity > 0 ? Math.round((enrolledCount / capacity) * 100) : 0;
      return {
        classId: cls.classId,
        className: `${cls.program.programName} - ${cls.groupName}`,
        programName: cls.program.programName,
        teacherName: cls.teacher.name,
        enrolledCount,
        capacity,
        occupancyRate,
      };
    });

    const classOccupancy = [...occupancyAll]
      .sort((a, b) => b.occupancyRate - a.occupancyRate || b.enrolledCount - a.enrolledCount)
      .slice(0, 8);

    const workloadMap = new Map<
      string,
      { teacherId: string; teacherName: string; classCount: number; totalStudents: number }
    >();

    for (const cls of classes) {
      const existing = workloadMap.get(cls.teacher.teacherId) ?? {
        teacherId: cls.teacher.teacherId,
        teacherName: cls.teacher.name,
        classCount: 0,
        totalStudents: 0,
      };
      existing.classCount += 1;
      existing.totalStudents += cls.enrollments.length;
      workloadMap.set(cls.teacher.teacherId, existing);
    }

    const teacherWorkloads = Array.from(workloadMap.values()).sort(
      (a, b) => b.totalStudents - a.totalStudents || b.classCount - a.classCount
    );

    return { classOccupancy, teacherWorkloads };
  }

  static async getAssessmentsAnalytics(
    query: AnalyticsQueryInput
  ): Promise<AssessmentsAnalyticsData> {
    const window = resolveDateWindow(query);

    const assessments = await prisma.assessment.findMany({
      where: {
        assessmentDate: {
          gte: window.rangeStartUtc,
          lte: window.rangeEndUtc,
        },
      },
      select: {
        totalScore: true,
        isValidated: true,
        modelSuggestedLevel: true,
        finalLaoshiLevel: true,
      },
    });

    const totalAssessments = assessments.length;
    let validatedByLaoshi = 0;
    let scoreSum = 0;
    let aiComparedCount = 0;
    let aiAgreedCount = 0;

    const bucketCounts: Record<AssessmentScoreBucket['rangeLabel'], number> = {
      '< 60': 0,
      '60-69': 0,
      '70-79': 0,
      '80-89': 0,
      '90-100': 0,
    };

    for (const item of assessments) {
      scoreSum += item.totalScore;
      if (item.isValidated) {
        validatedByLaoshi += 1;
        if (item.finalLaoshiLevel && item.modelSuggestedLevel) {
          aiComparedCount += 1;
          if (item.finalLaoshiLevel.trim() === item.modelSuggestedLevel.trim()) {
            aiAgreedCount += 1;
          }
        }
      }

      if (item.totalScore < 60) {
        bucketCounts['< 60'] += 1;
      } else if (item.totalScore < 70) {
        bucketCounts['60-69'] += 1;
      } else if (item.totalScore < 80) {
        bucketCounts['70-79'] += 1;
      } else if (item.totalScore < 90) {
        bucketCounts['80-89'] += 1;
      } else {
        bucketCounts['90-100'] += 1;
      }
    }

    const averageScore =
      totalAssessments > 0 ? Math.round((scoreSum / totalAssessments) * 10) / 10 : 0;
    const aiAgreementRate =
      aiComparedCount > 0 ? Math.round((aiAgreedCount / aiComparedCount) * 100) : 0;

    const assessmentScoreBuckets: AssessmentScoreBucket[] = [
      { rangeLabel: '< 60', count: bucketCounts['< 60'] },
      { rangeLabel: '60-69', count: bucketCounts['60-69'] },
      { rangeLabel: '70-79', count: bucketCounts['70-79'] },
      { rangeLabel: '80-89', count: bucketCounts['80-89'] },
      { rangeLabel: '90-100', count: bucketCounts['90-100'] },
    ];

    return {
      assessmentSummary: {
        totalAssessments,
        validatedByLaoshi,
        pendingValidation: totalAssessments - validatedByLaoshi,
        averageScore,
        aiAgreementRate,
      },
      assessmentScoreBuckets,
    };
  }

  static async getReviewsAnalytics(query: AnalyticsQueryInput): Promise<ReviewsAnalyticsData> {
    const window = resolveDateWindow(query);

    const reviews = await prisma.review.findMany({
      where: {
        reviewDate: {
          gte: window.rangeStartUtc,
          lte: window.rangeEndUtc,
        },
      },
      select: {
        rating: true,
        sentimentLabel: true,
      },
    });

    const totalReviews = reviews.length;
    let ratingSum = 0;
    let positifCount = 0;
    let negatifCount = 0;
    let unlabeledCount = 0;
    const ratingCounts = new Map<number, number>([
      [5, 0],
      [4, 0],
      [3, 0],
      [2, 0],
      [1, 0],
    ]);

    for (const review of reviews) {
      ratingSum += review.rating;
      ratingCounts.set(review.rating, (ratingCounts.get(review.rating) ?? 0) + 1);
      if (review.sentimentLabel === 'positif') {
        positifCount += 1;
      } else if (review.sentimentLabel === 'negatif') {
        negatifCount += 1;
      } else {
        unlabeledCount += 1;
      }
    }

    const averageRating = totalReviews > 0 ? Math.round((ratingSum / totalReviews) * 10) / 10 : 0;

    const ratingDistribution: RatingDistributionItem[] = ([5, 4, 3, 2, 1] as const).map(
      (rating) => ({
        rating,
        label: `${rating} Bintang`,
        count: ratingCounts.get(rating) ?? 0,
      })
    );

    return {
      reviewSummary: {
        totalReviews,
        averageRating,
        positifCount,
        negatifCount,
        unlabeledCount,
      },
      ratingDistribution,
    };
  }

  static async getFinanceAnalytics(query: AnalyticsQueryInput): Promise<FinanceAnalyticsData> {
    const window = resolveDateWindow(query);

    const [ledgerRows, paymentRows, refundRows] = await Promise.all([
      prisma.ledger.findMany({
        where: {
          txDate: {
            gte: window.rangeStartUtc,
            lte: window.rangeEndUtc,
          },
        },
        select: {
          txDate: true,
          txType: true,
          category: true,
          amountIdr: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          paidDate: {
            gte: window.rangeStartUtc,
            lte: window.rangeEndUtc,
          },
        },
        select: {
          method: true,
          paymentKind: true,
          amountIdr: true,
        },
      }),
      prisma.refund.findMany({
        where: {
          requestDate: {
            gte: window.rangeStartUtc,
            lte: window.rangeEndUtc,
          },
        },
        select: {
          registrationId: true,
          requestDate: true,
          isEligible: true,
        },
      }),
    ]);

    const cashflowByMonth = new Map<string, { incomeIdr: number; expenseIdr: number }>();
    const expenseByCategory = new Map<string, number>();

    for (const row of ledgerRows) {
      const monthKey = toJakartaMonthKey(row.txDate);
      const amount = toNumber(row.amountIdr);
      const entry = cashflowByMonth.get(monthKey) ?? { incomeIdr: 0, expenseIdr: 0 };
      if (row.txType === 'masuk') {
        entry.incomeIdr += amount;
      } else {
        entry.expenseIdr += amount;
        expenseByCategory.set(row.category, (expenseByCategory.get(row.category) ?? 0) + amount);
      }
      cashflowByMonth.set(monthKey, entry);
    }

    const financeCashflow = window.buckets.map((bucket) => {
      const totals = cashflowByMonth.get(bucket.month) ?? { incomeIdr: 0, expenseIdr: 0 };
      return {
        month: bucket.month,
        label: bucket.label,
        incomeIdr: totals.incomeIdr,
        expenseIdr: totals.expenseIdr,
        netIdr: totals.incomeIdr - totals.expenseIdr,
      };
    });

    const methodMap = new Map<string, { amountIdr: number; count: number }>();
    const kindMap = new Map<string, { amountIdr: number; count: number }>();

    for (const payment of paymentRows) {
      const amount = toNumber(payment.amountIdr);
      const methodEntry = methodMap.get(payment.method) ?? { amountIdr: 0, count: 0 };
      methodEntry.amountIdr += amount;
      methodEntry.count += 1;
      methodMap.set(payment.method, methodEntry);

      const kindEntry = kindMap.get(payment.paymentKind) ?? { amountIdr: 0, count: 0 };
      kindEntry.amountIdr += amount;
      kindEntry.count += 1;
      kindMap.set(payment.paymentKind, kindEntry);
    }

    const methodConfig: Array<{
      key: FinanceMethodItem['key'];
      label: string;
      tone: AnalyticsTone;
    }> = [
      { key: 'transfer', label: 'Transfer Bank', tone: 'primary' },
      { key: 'qris', label: 'QRIS', tone: 'success' },
      { key: 'tunai', label: 'Tunai', tone: 'warning' },
    ];
    const financePaymentMethods: FinanceMethodItem[] = methodConfig.map((item) => {
      const stat = methodMap.get(item.key) ?? { amountIdr: 0, count: 0 };
      return {
        key: item.key,
        label: item.label,
        amountIdr: stat.amountIdr,
        count: stat.count,
        tone: item.tone,
      };
    });

    const kindConfig: Array<{
      key: FinancePaymentKindItem['key'];
      label: string;
      tone: AnalyticsTone;
    }> = [
      { key: 'pelunasan', label: 'Pelunasan', tone: 'success' },
      { key: 'dp', label: 'DP (Uang Muka)', tone: 'warning' },
    ];
    const financePaymentKinds: FinancePaymentKindItem[] = kindConfig.map((item) => {
      const stat = kindMap.get(item.key) ?? { amountIdr: 0, count: 0 };
      return {
        key: item.key,
        label: item.label,
        amountIdr: stat.amountIdr,
        count: stat.count,
        tone: item.tone,
      };
    });

    const expenseConfig: Array<{
      key: FinanceExpenseCategoryItem['key'];
      label: string;
      tone: AnalyticsTone;
    }> = [
      { key: 'gaji_pengajar', label: 'Gaji Pengajar', tone: 'primary' },
      { key: 'sewa_studio', label: 'Sewa Tempat / Kelas', tone: 'warning' },
      { key: 'iklan', label: 'Iklan & Promosi', tone: 'neutral' },
      { key: 'internet_listrik', label: 'Internet & Listrik', tone: 'success' },
      { key: 'operasional_lain', label: 'Operasional Lainnya', tone: 'danger' },
    ];
    const financeExpenseCategories: FinanceExpenseCategoryItem[] = expenseConfig.map((item) => ({
      key: item.key,
      label: item.label,
      amountIdr: expenseByCategory.get(item.key) ?? 0,
      tone: item.tone,
    }));

    const eligibleRegistrationIds = refundRows
      .filter((r) => r.isEligible)
      .map((r) => r.registrationId);

    let totalRefundAmountIdr = 0;
    if (eligibleRegistrationIds.length > 0) {
      const paidAgg = await prisma.payment.aggregate({
        where: { registrationId: { in: eligibleRegistrationIds } },
        _sum: { amountIdr: true },
      });
      totalRefundAmountIdr = toNumber(paidAgg._sum.amountIdr);
    }

    const eligibleCount = refundRows.filter((r) => r.isEligible).length;
    const totalRequests = refundRows.length;

    const refundTrendMap = new Map<string, { eligibleCount: number; ineligibleCount: number }>();
    for (const refund of refundRows) {
      const monthKey = toJakartaMonthKey(refund.requestDate);
      const entry = refundTrendMap.get(monthKey) ?? { eligibleCount: 0, ineligibleCount: 0 };
      if (refund.isEligible) {
        entry.eligibleCount += 1;
      } else {
        entry.ineligibleCount += 1;
      }
      refundTrendMap.set(monthKey, entry);
    }

    const financeRefundTrends = window.buckets.map((bucket) => {
      const entry = refundTrendMap.get(bucket.month) ?? { eligibleCount: 0, ineligibleCount: 0 };
      return {
        month: bucket.month,
        label: bucket.label,
        eligibleCount: entry.eligibleCount,
        ineligibleCount: entry.ineligibleCount,
        totalRequests: entry.eligibleCount + entry.ineligibleCount,
      };
    });

    return {
      financeCashflow,
      financePaymentMethods,
      financePaymentKinds,
      financeExpenseCategories,
      financeRefundSummary: {
        totalRequests,
        eligibleCount,
        ineligibleCount: totalRequests - eligibleCount,
        totalRefundAmountIdr,
      },
      financeRefundTrends,
    };
  }

  static async getOverview(
    query: AnalyticsQueryInput,
    role: UserRole
  ): Promise<AnalyticsOverviewData> {
    const includeFinance = role !== 'laoshi';

    const [students, classes, assessments, reviews, finance] = await Promise.all([
      this.getStudentsAnalytics(query),
      this.getClassesAnalytics(),
      this.getAssessmentsAnalytics(query),
      this.getReviewsAnalytics(query),
      includeFinance ? this.getFinanceAnalytics(query) : Promise.resolve(null),
    ]);

    const base: AnalyticsOverviewData = {
      period: query.period,
      generatedAt: new Date().toISOString(),
      ...students,
      ...classes,
      ...assessments,
      ...reviews,
    };

    if (finance) {
      return {
        ...base,
        ...finance,
      };
    }

    return base;
  }
}
