import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import {
  ReviewListResponse,
  ReviewResponse,
  ReviewSentimentType,
} from '../../types/review.types.js';
import { generateSequentialCode } from '../../utils/schedule.util.js';
import { FinanceServiceError } from '../finance/finance.service.js';
import { CreateReviewInput, ReviewQueryInput, UpdateReviewInput } from './reviews.schema.js';

interface ReviewRow {
  reviewId: string;
  studentId: string;
  reviewDate: Date;
  rating: number;
  reviewText: string;
  sentimentLabel: string | null;
  labelSource: string | null;
  student?: { fullName: string } | null;
}

function mapReview(row: ReviewRow): ReviewResponse {
  return {
    reviewId: row.reviewId,
    studentId: row.studentId,
    studentName: row.student?.fullName ?? null,
    reviewDate: row.reviewDate.toISOString().slice(0, 10),
    rating: row.rating,
    reviewText: row.reviewText,
    sentimentLabel: row.sentimentLabel ? (row.sentimentLabel as ReviewSentimentType) : null,
    labelSource: row.labelSource,
  };
}

export class ReviewsService {
  static async getAllReviews(query: ReviewQueryInput): Promise<ReviewListResponse> {
    const where: Prisma.ReviewWhereInput = {};

    if (query.search) {
      where.OR = [
        { reviewId: { contains: query.search, mode: 'insensitive' } },
        { studentId: { contains: query.search, mode: 'insensitive' } },
        { reviewText: { contains: query.search, mode: 'insensitive' } },
        { student: { fullName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    if (query.studentId) {
      where.studentId = query.studentId;
    }

    if (query.rating !== undefined) {
      where.rating = query.rating;
    }

    if (query.sentimentLabel) {
      where.sentimentLabel = query.sentimentLabel;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, rows, ratingAgg, positifCount, negatifCount] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ reviewDate: 'desc' }, { reviewId: 'desc' }],
        include: {
          student: { select: { fullName: true } },
        },
      }),
      prisma.review.aggregate({
        where,
        _avg: { rating: true },
      }),
      prisma.review.count({ where: { ...where, sentimentLabel: 'positif' } }),
      prisma.review.count({ where: { ...where, sentimentLabel: 'negatif' } }),
    ]);

    const avgRatingRaw = ratingAgg._avg.rating ?? 0;

    return {
      reviews: rows.map((row) => mapReview(row)),
      summary: {
        totalReviews: total,
        averageRating: Math.round(avgRatingRaw * 100) / 100,
        positifCount,
        negatifCount,
        unlabeledCount: Math.max(0, total - positifCount - negatifCount),
      },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getReviewById(reviewId: string): Promise<ReviewResponse | null> {
    const review = await prisma.review.findUnique({
      where: { reviewId },
      include: {
        student: { select: { fullName: true } },
      },
    });
    return review ? mapReview(review) : null;
  }

  static async createReview(input: CreateReviewInput): Promise<ReviewResponse> {
    const student = await prisma.student.findUnique({
      where: { studentId: input.studentId },
      select: { studentId: true, fullName: true },
    });

    if (!student) {
      throw new FinanceServiceError(404, 'Data siswa tidak ditemukan');
    }

    const existingReviews = await prisma.review.findMany({ select: { reviewId: true } });
    const reviewId = generateSequentialCode(
      existingReviews.map((r) => r.reviewId),
      'RV',
      4
    );

    const created = await prisma.review.create({
      data: {
        reviewId,
        studentId: student.studentId,
        reviewDate: input.reviewDate ? new Date(`${input.reviewDate}T00:00:00.000Z`) : new Date(),
        rating: input.rating,
        reviewText: input.reviewText,
        sentimentLabel: input.sentimentLabel ?? null,
        labelSource: input.labelSource ?? null,
      },
      include: {
        student: { select: { fullName: true } },
      },
    });

    return mapReview(created);
  }

  static async updateReview(
    reviewId: string,
    input: UpdateReviewInput
  ): Promise<ReviewResponse | null> {
    const existing = await prisma.review.findUnique({ where: { reviewId } });
    if (!existing) {
      return null;
    }

    const updated = await prisma.review.update({
      where: { reviewId },
      data: {
        ...(input.reviewDate !== undefined
          ? { reviewDate: new Date(`${input.reviewDate}T00:00:00.000Z`) }
          : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.reviewText !== undefined ? { reviewText: input.reviewText } : {}),
        ...(input.sentimentLabel !== undefined ? { sentimentLabel: input.sentimentLabel } : {}),
        ...(input.labelSource !== undefined ? { labelSource: input.labelSource } : {}),
      },
      include: {
        student: { select: { fullName: true } },
      },
    });

    return mapReview(updated);
  }

  static async deleteReview(reviewId: string): Promise<ReviewResponse | null> {
    const existing = await prisma.review.findUnique({
      where: { reviewId },
      include: {
        student: { select: { fullName: true } },
      },
    });
    if (!existing) {
      return null;
    }

    await prisma.review.delete({ where: { reviewId } });
    return mapReview(existing);
  }
}
