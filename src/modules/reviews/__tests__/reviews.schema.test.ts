import { describe, it, expect } from 'vitest';
import { createReviewSchema, reviewQuerySchema, updateReviewSchema } from '../reviews.schema.js';

describe('Reviews Zod Schemas', () => {
  it('should accept valid createReviewSchema and normalize sentimentLabel', () => {
    const res = createReviewSchema.safeParse({
      studentId: 'S0001',
      rating: 5,
      reviewText: 'Materi sangat jelas dan mudah dipahami.',
      sentimentLabel: 'POSITIF',
      reviewDate: '2026-11-14',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.sentimentLabel).toBe('positif');
      expect(res.data.rating).toBe(5);
    }
  });

  it('should reject out-of-range rating and empty reviewText', () => {
    expect(
      createReviewSchema.safeParse({
        studentId: 'S0001',
        rating: 6,
        reviewText: 'Bagus',
      }).success
    ).toBe(false);

    expect(
      createReviewSchema.safeParse({
        studentId: 'S0001',
        rating: 4,
        reviewText: '   ',
      }).success
    ).toBe(false);
  });

  it('should reject empty updateReviewSchema and invalid sentiment filter', () => {
    expect(updateReviewSchema.safeParse({}).success).toBe(false);
    expect(
      reviewQuerySchema.safeParse({
        sentimentLabel: 'netral',
      }).success
    ).toBe(false);
  });
});
