import { z } from 'zod';
import { isValidIsoDate } from '../finance/finance.schema.js';

const optionalQueryBool = (fieldName: string) =>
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

export const programQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .transform((val) => (val === '' ? undefined : val))
    .optional(),
  programType: z
    .string()
    .trim()
    .transform((val) => (val === '' ? undefined : val.toLowerCase()))
    .optional(),
  isActive: optionalQueryBool('isActive'),
  requiresPretest: optionalQueryBool('requiresPretest'),
});

export const programIdParamSchema = z.object({
  id: z.string({ message: 'ID program wajib diisi' }).trim().min(1, 'ID program wajib diisi'),
});

export const createProgramSchema = z.object({
  programName: z
    .string({ message: 'Nama program wajib diisi' })
    .trim()
    .min(1, 'Nama program wajib diisi'),
  programType: z
    .string({ message: 'Jenis program wajib diisi' })
    .trim()
    .min(1, 'Jenis program wajib diisi')
    .transform((val) => val.toLowerCase()),
  levelCode: z
    .string({ message: 'Kode level wajib diisi' })
    .trim()
    .min(1, 'Kode level wajib diisi'),
  availableModes: z
    .string({ message: 'Mode tersedia wajib diisi' })
    .trim()
    .min(1, 'Mode tersedia wajib diisi'),
  priceIdr: z
    .number({ message: 'Harga program harus berupa angka' })
    .nonnegative('Harga program tidak boleh negatif'),
  defaultQuota: z
    .number({ message: 'Kuota default harus berupa angka' })
    .int('Kuota default harus bilangan bulat')
    .min(1, 'Kuota minimal 1 siswa')
    .default(15),
  sessionCount: z
    .number({ message: 'Jumlah pertemuan harus berupa angka' })
    .int('Jumlah pertemuan harus bilangan bulat')
    .min(1, 'Jumlah pertemuan minimal 1')
    .default(20),
  requiresPretest: z.boolean().optional().default(false),
  requiredHskCert: z.string().trim().min(1).nullable().optional(),
  packageComponents: z.string().trim().min(1).nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateProgramSchema = z
  .object({
    programName: z.string().trim().min(1, 'Nama program tidak boleh kosong').optional(),
    programType: z
      .string()
      .trim()
      .min(1, 'Jenis program tidak boleh kosong')
      .transform((val) => val.toLowerCase())
      .optional(),
    levelCode: z.string().trim().min(1, 'Kode level tidak boleh kosong').optional(),
    availableModes: z.string().trim().min(1, 'Mode tersedia tidak boleh kosong').optional(),
    priceIdr: z.number().nonnegative('Harga program tidak boleh negatif').optional(),
    defaultQuota: z.number().int().min(1, 'Kuota minimal 1 siswa').optional(),
    sessionCount: z.number().int().min(1, 'Jumlah pertemuan minimal 1').optional(),
    requiresPretest: z.boolean().optional(),
    requiredHskCert: z.string().trim().min(1).nullable().optional(),
    packageComponents: z.string().trim().min(1).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan program',
  });

export type ProgramQueryInput = z.infer<typeof programQuerySchema>;
export type CreateProgramInput = z.infer<typeof createProgramSchema>;
export type UpdateProgramInput = z.infer<typeof updateProgramSchema>;

// ==========================================
// TEACHER SCHEMAS
// ==========================================

export const teacherIdParamSchema = z.object({
  id: z.string({ message: 'ID pengajar wajib diisi' }).trim().min(1, 'ID pengajar wajib diisi'),
});

export const createTeacherSchema = z.object({
  name: z
    .string({ message: 'Nama pengajar wajib diisi' })
    .trim()
    .min(1, 'Nama pengajar wajib diisi')
    .max(100, 'Nama pengajar maksimal 100 karakter'),
  specialization: z
    .string({ message: 'Spesialisasi pengajar wajib diisi' })
    .trim()
    .min(1, 'Spesialisasi pengajar wajib diisi')
    .max(255, 'Spesialisasi pengajar maksimal 255 karakter'),
});

export const updateTeacherSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama pengajar tidak boleh kosong')
      .max(100, 'Nama pengajar maksimal 100 karakter')
      .optional(),
    specialization: z
      .string()
      .trim()
      .min(1, 'Spesialisasi pengajar tidak boleh kosong')
      .max(255, 'Spesialisasi pengajar maksimal 255 karakter')
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan data pengajar',
  });

export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateTeacherInput = z.infer<typeof updateTeacherSchema>;

// ==========================================
// PERIOD SCHEMAS
// ==========================================

const MONTH_FORMAT_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const PERIOD_ID_REGEX = /^[A-Za-z0-9_-]{2,32}$/;

const isoDateFieldSchema = (label: string) =>
  z
    .string({ message: `${label} wajib diisi` })
    .trim()
    .refine(isValidIsoDate, {
      message: `${label} harus menggunakan format YYYY-MM-DD yang valid`,
    });

export const periodIdParamSchema = z.object({
  id: z.string({ message: 'ID periode wajib diisi' }).trim().min(1, 'ID periode wajib diisi'),
});

export const createPeriodSchema = z
  .object({
    periodId: z
      .string()
      .trim()
      .regex(PERIOD_ID_REGEX, 'ID periode hanya boleh berisi huruf, angka, _ atau -')
      .optional(),
    month: z
      .string({ message: 'Bulan periode wajib diisi' })
      .trim()
      .regex(MONTH_FORMAT_REGEX, 'Format bulan periode harus YYYY-MM (contoh: 2026-12)'),
    startDate: isoDateFieldSchema('Tanggal mulai periode'),
    endDate: isoDateFieldSchema('Tanggal selesai periode'),
    dpDeadline: isoDateFieldSchema('Batas pembayaran DP'),
  })
  .superRefine((data, ctx) => {
    if (data.startDate >= data.endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'Tanggal selesai periode harus lebih akhir dari tanggal mulai',
      });
    }
    if (data.dpDeadline > data.endDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dpDeadline'],
        message: 'Batas DP tidak boleh melewati tanggal selesai periode',
      });
    }
  });

export const updatePeriodSchema = z
  .object({
    month: z
      .string()
      .trim()
      .regex(MONTH_FORMAT_REGEX, 'Format bulan periode harus YYYY-MM (contoh: 2026-12)')
      .optional(),
    startDate: isoDateFieldSchema('Tanggal mulai periode').optional(),
    endDate: isoDateFieldSchema('Tanggal selesai periode').optional(),
    dpDeadline: isoDateFieldSchema('Batas pembayaran DP').optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan data periode',
  });

export type CreatePeriodInput = z.infer<typeof createPeriodSchema>;
export type UpdatePeriodInput = z.infer<typeof updatePeriodSchema>;
