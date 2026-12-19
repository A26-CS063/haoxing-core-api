import { z } from 'zod';
import { isValidIsoDate } from '../finance/finance.schema.js';

export const ANALYTICS_PERIODS = ['3m', '6m', '12m'] as const;

const optionalIsoDateSchema = (label: string) =>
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
        message: `${label} harus menggunakan format YYYY-MM-DD yang valid`,
      })
      .optional()
  );

export const analyticsQuerySchema = z
  .object({
    period: z.preprocess(
      (val) => {
        if (typeof val === 'string') {
          const trimmed = val.trim().toLowerCase();
          return trimmed === '' ? undefined : trimmed;
        }
        return val;
      },
      z
        .enum(ANALYTICS_PERIODS, {
          message: 'Parameter period harus berupa salah satu dari: 3m, 6m, 12m',
        })
        .optional()
        .default('6m')
    ),
    startDate: optionalIsoDateSchema('startDate'),
    endDate: optionalIsoDateSchema('endDate'),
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

export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;
