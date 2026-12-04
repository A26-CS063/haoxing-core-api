import { z } from 'zod';
import { isValidIsoDate } from '../finance/finance.schema.js';

export const FAQ_QUERY_STATUSES = ['success', 'failed'] as const;

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

const optionalQueryStatusSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim().toLowerCase();
      return trimmed === '' ? undefined : trimmed;
    }
    return val;
  },
  z
    .enum(FAQ_QUERY_STATUSES, {
      message: 'Filter status harus berupa salah satu dari: success, failed',
    })
    .optional()
);

const optionalIsoDateFilterSchema = (fieldLabel: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? undefined : trimmed;
      }
      return val;
    },
    z
      .string()
      .refine(isValidIsoDate, {
        message: `${fieldLabel} harus menggunakan format YYYY-MM-DD yang valid`,
      })
      .optional()
  );

export const askFaqSchema = z.preprocess(
  (raw) => {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const record = raw as Record<string, unknown>;
      if (record.pertanyaan === undefined && typeof record.question === 'string') {
        return { ...record, pertanyaan: record.question };
      }
    }
    return raw;
  },
  z.object({
    pertanyaan: z
      .string({ message: 'Pertanyaan FAQ wajib diisi' })
      .trim()
      .min(3, 'Pertanyaan FAQ minimal 3 karakter')
      .max(500, 'Pertanyaan FAQ maksimal 500 karakter'),
  })
);

export const fastApiFaqResponseSchema = z.object({
  jawaban: z.string({ message: 'Field jawaban dari layanan AI tidak valid' }),
  sumber: z.array(z.string()).default([]),
  mode: z.string().default('generative'),
});

export const faqHistoryQuerySchema = z
  .object({
    search: optionalTrimmedString,
    status: optionalQueryStatusSchema,
    mode: optionalTrimmedString,
    startDate: optionalIsoDateFilterSchema('startDate'),
    endDate: optionalIsoDateFilterSchema('endDate'),
    page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
    limit: z.coerce
      .number()
      .int()
      .min(1, 'Limit minimal 1')
      .max(500, 'Limit maksimal 500')
      .optional()
      .default(50),
  })
  .superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.startDate > data.endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'Tanggal mulai tidak boleh lebih besar dari tanggal akhir',
      });
    }
  });

export const faqIdParamSchema = z.object({
  id: z.string({ message: 'ID riwayat FAQ wajib diisi' }).trim().uuid('ID riwayat FAQ tidak valid'),
});

export type AskFaqInput = z.infer<typeof askFaqSchema>;
export type FaqHistoryQueryInput = z.infer<typeof faqHistoryQuerySchema>;
