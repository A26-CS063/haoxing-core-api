import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    student: { findUnique: vi.fn() },
    review: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      aggregate: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { prisma } from '../../../config/database.js';
import { ReviewsService } from '../reviews.service.js';

describe('ReviewsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return paginated reviews with summary statistics', async () => {
    vi.mocked(prisma.review.count)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(7)
      .mockResolvedValueOnce(2);
    vi.mocked(prisma.review.findMany).mockResolvedValue([
      {
        reviewId: 'RV0001',
        studentId: 'S0042',
        reviewDate: new Date('2026-07-09T00:00:00.000Z'),
        rating: 5,
        reviewText: 'Laoshi sabar dan jelas menjelaskan.',
        sentimentLabel: 'positif',
        labelSource: 'sintetis_templat',
        student: { fullName: 'Andi' },
      } as never,
    ]);
    vi.mocked(prisma.review.aggregate).mockResolvedValue({
      _avg: { rating: 4.35 },
    } as never);

    const res = await ReviewsService.getAllReviews({ page: 1, limit: 50 });

    expect(res.reviews).toHaveLength(1);
    expect(res.summary).toEqual({
      totalReviews: 10,
      averageRating: 4.35,
      positifCount: 7,
      negatifCount: 2,
      unlabeledCount: 1,
    });
  });

  it('should throw 404 when creating review for unknown student and generate RV code when valid', async () => {
    vi.mocked(prisma.student.findUnique).mockResolvedValue(null);
    await expect(
      ReviewsService.createReview({
        studentId: 'S9999',
        rating: 5,
        reviewText: 'Bagus',
      })
    ).rejects.toMatchObject({ statusCode: 404 });

    vi.mocked(prisma.student.findUnique).mockResolvedValue({
      studentId: 'S0001',
      fullName: 'Budi',
    } as never);
    vi.mocked(prisma.review.findMany).mockResolvedValue([{ reviewId: 'RV0303' }] as never);
    vi.mocked(prisma.review.create).mockResolvedValue({
      reviewId: 'RV0304',
      studentId: 'S0001',
      reviewDate: new Date('2026-12-02T00:00:00.000Z'),
      rating: 5,
      reviewText: 'Sangat baik',
      sentimentLabel: 'positif',
      labelSource: 'admin_manual',
      student: { fullName: 'Budi' },
    } as never);

    const created = await ReviewsService.createReview({
      studentId: 'S0001',
      reviewDate: '2026-12-02',
      rating: 5,
      reviewText: 'Sangat baik',
      sentimentLabel: 'positif',
      labelSource: 'admin_manual',
    });

    expect(created.reviewId).toBe('RV0304');
    expect(created.studentName).toBe('Budi');
  });
});
