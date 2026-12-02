import { z } from 'zod';
import { isValidIsoDate } from '../finance/finance.schema.js';

export const REVIEW_SENTIMENTS = ['positif', 'negatif'] as const;

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

const optionalQuerySentimentSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim().toLowerCase();
      return trimmed === '' ? undefined : trimmed;
    }
    return val;
  },
  z
    .enum(REVIEW_SENTIMENTS, {
      message: 'Filter sentimen harus berupa salah satu dari: positif, negatif',
    })
    .optional()
);

const nullableSentimentSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z
    .enum(REVIEW_SENTIMENTS, {
      message: 'Label sentimen harus berupa salah satu dari: positif, negatif',
    })
    .nullable()
);

export const createReviewSchema = z.object({
  studentId: z.string({ message: 'ID siswa wajib diisi' }).trim().min(1, 'ID siswa wajib diisi'),
  reviewDate: z
    .string()
    .trim()
    .refine(isValidIsoDate, {
      message: 'Tanggal ulasan harus menggunakan format YYYY-MM-DD yang valid',
    })
    .optional(),
  rating: z.coerce
    .number({ message: 'Rating wajib berupa angka' })
    .int('Rating harus berupa bilangan bulat')
    .min(1, 'Rating minimal 1')
    .max(5, 'Rating maksimal 5'),
  reviewText: z
    .string({ message: 'Teks ulasan wajib diisi' })
    .trim()
    .min(1, 'Teks ulasan wajib diisi'),
  sentimentLabel: nullableSentimentSchema.optional(),
  labelSource: z.string().trim().min(1, 'Sumber label tidak boleh kosong').nullable().optional(),
});

export const updateReviewSchema = z
  .object({
    reviewDate: z
      .string()
      .trim()
      .refine(isValidIsoDate, {
        message: 'Tanggal ulasan harus menggunakan format YYYY-MM-DD yang valid',
      })
      .optional(),
    rating: z.coerce
      .number({ message: 'Rating harus berupa angka' })
      .int('Rating harus berupa bilangan bulat')
      .min(1, 'Rating minimal 1')
      .max(5, 'Rating maksimal 5')
      .optional(),
    reviewText: z.string().trim().min(1, 'Teks ulasan tidak boleh kosong').optional(),
    sentimentLabel: nullableSentimentSchema.optional(),
    labelSource: z.string().trim().min(1, 'Sumber label tidak boleh kosong').nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan ulasan',
  });

export const reviewQuerySchema = z.object({
  search: optionalTrimmedString,
  studentId: optionalTrimmedString,
  rating: z.coerce
    .number()
    .int('Filter rating harus berupa bilangan bulat')
    .min(1, 'Filter rating minimal 1')
    .max(5, 'Filter rating maksimal 5')
    .optional(),
  sentimentLabel: optionalQuerySentimentSchema,
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(500, 'Limit maksimal 500')
    .optional()
    .default(50),
});

export const reviewIdParamSchema = z.object({
  id: z.string({ message: 'ID ulasan wajib diisi' }).trim().min(1, 'ID ulasan wajib diisi'),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
export type ReviewQueryInput = z.infer<typeof reviewQuerySchema>;
