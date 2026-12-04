import { describe, it, expect } from 'vitest';
import {
  askFaqSchema,
  faqHistoryQuerySchema,
  faqIdParamSchema,
  fastApiFaqResponseSchema,
} from '../faq.schema.js';

describe('FAQ Zod Schemas', () => {
  it('should accept pertanyaan and support question alias', () => {
    const direct = askFaqSchema.safeParse({
      pertanyaan: '  halo mau tanya tanya kelas nih  ',
    });
    expect(direct.success).toBe(true);
    if (direct.success) {
      expect(direct.data.pertanyaan).toBe('halo mau tanya tanya kelas nih');
    }

    const aliased = askFaqSchema.safeParse({
      question: 'Jadwal kelas offline HSK 1 kapan?',
    });
    expect(aliased.success).toBe(true);
    if (aliased.success) {
      expect(aliased.data.pertanyaan).toBe('Jadwal kelas offline HSK 1 kapan?');
    }
  });

  it('should reject empty, too-short, and oversized FAQ questions', () => {
    expect(askFaqSchema.safeParse({ pertanyaan: '' }).success).toBe(false);
    expect(askFaqSchema.safeParse({ pertanyaan: 'hi' }).success).toBe(false);
    expect(askFaqSchema.safeParse({ pertanyaan: 'a'.repeat(501) }).success).toBe(false);
  });

  it('should validate upstream FastAPI payload, query filters, and UUID params', () => {
    expect(
      fastApiFaqResponseSchema.safeParse({
        jawaban: 'Halo',
        sumber: ['Info kelas'],
        mode: 'generative',
      }).success
    ).toBe(true);

    expect(
      faqHistoryQuerySchema.safeParse({
        status: 'SUCCESS',
        startDate: '2026-12-01',
        endDate: '2026-12-04',
      }).success
    ).toBe(true);

    expect(
      faqHistoryQuerySchema.safeParse({
        startDate: '2026-12-10',
        endDate: '2026-12-01',
      }).success
    ).toBe(false);

    expect(faqIdParamSchema.safeParse({ id: '550e8400-e29b-41d4-a716-446655440000' }).success).toBe(
      true
    );
    expect(faqIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });
});
