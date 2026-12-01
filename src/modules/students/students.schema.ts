import { z } from 'zod';

const STUDENT_STATUSES = ['calon', 'terdaftar', 'aktif', 'selesai', 'batal'] as const;

const normalizedStatusSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z.enum(STUDENT_STATUSES, {
    message: 'Status siswa harus berupa salah satu dari: calon, terdaftar, aktif, selesai, batal',
  })
);

const optionalQueryStatusSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim().toLowerCase();
      return trimmed === '' ? undefined : trimmed;
    }
    return val;
  },
  z
    .enum(STUDENT_STATUSES, {
      message:
        'Filter status harus berupa salah satu dari: calon, terdaftar, aktif, selesai, batal',
    })
    .optional()
);

const optionalQueryBooleanSchema = (fieldName: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const trimmed = val.trim().toLowerCase();
        return trimmed === '' ? undefined : trimmed;
      }
      return val;
    },
    z
      .enum(['true', 'false'], {
        message: `Filter ${fieldName} harus bernilai true atau false`,
      })
      .optional()
  );

export const createStudentSchema = z.object({
  fullName: z
    .string({ message: 'Nama lengkap siswa wajib diisi' })
    .trim()
    .min(1, 'Nama lengkap siswa wajib diisi'),
  phone: z
    .string({ message: 'Nomor kontak siswa wajib diisi' })
    .trim()
    .min(1, 'Nomor kontak siswa wajib diisi'),
  city: z.string().trim().min(1, 'Kota asal tidak boleh kosong').nullable().optional(),
  age: z
    .number({ message: 'Usia harus berupa angka' })
    .int('Usia harus berupa bilangan bulat')
    .min(1, 'Usia minimal 1 tahun')
    .max(120, 'Usia maksimal 120 tahun')
    .nullable()
    .optional(),
  highestHskCert: z
    .string()
    .trim()
    .min(1, 'Sertifikat HSK tidak boleh kosong')
    .nullable()
    .optional(),
  status: normalizedStatusSchema.optional().default('calon'),
  hasPretest: z
    .boolean({ message: 'Status pre-test harus berupa boolean' })
    .optional()
    .default(false),
  recommendedHsk: z
    .string()
    .trim()
    .min(1, 'Rekomendasi level tidak boleh kosong')
    .nullable()
    .optional(),
  notes: z.string().trim().nullable().optional(),
});

export const updateStudentSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Nama lengkap siswa wajib diisi').optional(),
    phone: z.string().trim().min(1, 'Nomor kontak siswa wajib diisi').optional(),
    city: z.string().trim().min(1, 'Kota asal tidak boleh kosong').nullable().optional(),
    age: z
      .number({ message: 'Usia harus berupa angka' })
      .int('Usia harus berupa bilangan bulat')
      .min(1, 'Usia minimal 1 tahun')
      .max(120, 'Usia maksimal 120 tahun')
      .nullable()
      .optional(),
    highestHskCert: z
      .string()
      .trim()
      .min(1, 'Sertifikat HSK tidak boleh kosong')
      .nullable()
      .optional(),
    status: normalizedStatusSchema.optional(),
    hasPretest: z.boolean({ message: 'Status pre-test harus berupa boolean' }).optional(),
    recommendedHsk: z
      .string()
      .trim()
      .min(1, 'Rekomendasi level tidak boleh kosong')
      .nullable()
      .optional(),
    isArchived: z.boolean({ message: 'Status arsip harus berupa boolean' }).optional(),
    notes: z.string().trim().nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan data siswa',
  });

export const studentQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  status: optionalQueryStatusSchema,
  hasPretest: optionalQueryBooleanSchema('hasPretest'),
  isArchived: optionalQueryBooleanSchema('isArchived'),
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(500, 'Limit maksimal 500')
    .optional()
    .default(50),
});

export const studentIdParamSchema = z.object({
  id: z.string({ message: 'ID siswa wajib diisi' }).trim().min(1, 'ID siswa wajib diisi'),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type StudentQueryInput = z.infer<typeof studentQuerySchema>;
