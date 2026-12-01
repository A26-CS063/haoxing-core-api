import { z } from 'zod';
import { isValidTimeRange, parseTimeToMinutes } from '../../utils/schedule.util.js';

const timeField = (label: string) =>
  z
    .string({ message: `${label} wajib diisi` })
    .trim()
    .refine((val) => parseTimeToMinutes(val) >= 0, {
      message: `${label} harus berformat jam valid HH:mm (contoh: 08:45)`,
    });

export const classQuerySchema = z.object({
  periodId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  programId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  teacherId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .optional(),
  search: z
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

export const classIdParamSchema = z.object({
  id: z.string({ message: 'ID kelas wajib diisi' }).trim().min(1, 'ID kelas wajib diisi'),
});

export const createClassSchema = z
  .object({
    periodId: z
      .string({ message: 'Periode kelas wajib diisi' })
      .trim()
      .min(1, 'Periode kelas wajib diisi'),
    programId: z
      .string({ message: 'Program kelas wajib diisi' })
      .trim()
      .min(1, 'Program kelas wajib diisi'),
    groupName: z
      .string({ message: 'Kelompok kelas wajib diisi' })
      .trim()
      .min(1, 'Kelompok kelas wajib diisi'),
    teacherId: z
      .string({ message: 'Pengajar kelas wajib diisi' })
      .trim()
      .min(1, 'Pengajar kelas wajib diisi'),
    room: z.string({ message: 'Ruang kelas wajib diisi' }).trim().min(1, 'Ruang kelas wajib diisi'),
    startTime: timeField('Jam mulai'),
    endTime: timeField('Jam selesai'),
    quotaMax: z
      .number({ message: 'Kuota kelas harus berupa angka' })
      .int('Kuota kelas harus bilangan bulat')
      .min(1, 'Kuota kelas minimal 1 siswa')
      .optional(),
  })
  .refine((data) => isValidTimeRange(data.startTime, data.endTime), {
    message: 'Jam selesai harus lebih akhir daripada jam mulai',
    path: ['endTime'],
  });

export const updateClassSchema = z
  .object({
    groupName: z.string().trim().min(1, 'Kelompok kelas tidak boleh kosong').optional(),
    teacherId: z.string().trim().min(1, 'Pengajar tidak boleh kosong').optional(),
    room: z.string().trim().min(1, 'Ruang kelas tidak boleh kosong').optional(),
    startTime: timeField('Jam mulai').optional(),
    endTime: timeField('Jam selesai').optional(),
    quotaMax: z.number().int().min(1, 'Kuota kelas minimal 1 siswa').optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan kelas',
  });

export type ClassQueryInput = z.infer<typeof classQuerySchema>;
export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
