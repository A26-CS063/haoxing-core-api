import { z } from 'zod';

export const enrollmentQuerySchema = z.object({
  studentId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  classId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  periodId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(500, 'Limit maksimal 500')
    .optional()
    .default(50),
});

export const checkConflictQuerySchema = z.object({
  studentId: z.string({ message: 'ID siswa wajib diisi' }).trim().min(1, 'ID siswa wajib diisi'),
  classId: z.string({ message: 'ID kelas wajib diisi' }).trim().min(1, 'ID kelas wajib diisi'),
});

export const createEnrollmentSchema = z.object({
  studentId: z.string({ message: 'ID siswa wajib diisi' }).trim().min(1, 'ID siswa wajib diisi'),
  classId: z.string({ message: 'ID kelas wajib diisi' }).trim().min(1, 'ID kelas wajib diisi'),
  learningMode: z
    .preprocess(
      (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
      z.enum(['online', 'offline'], {
        message: 'Mode belajar harus berupa online atau offline',
      })
    )
    .optional()
    .default('offline'),
  needsDorm: z.boolean().optional().default(false),
  registrationId: z.string().trim().min(1).optional(),
  itemId: z.string().trim().min(1).optional(),
});

export const enrollmentIdParamSchema = z.object({
  id: z
    .string({ message: 'ID pendaftaran kelas wajib diisi' })
    .trim()
    .min(1, 'ID pendaftaran kelas wajib diisi'),
});

export type EnrollmentQueryInput = z.infer<typeof enrollmentQuerySchema>;
export type CheckConflictQueryInput = z.infer<typeof checkConflictQuerySchema>;
export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
