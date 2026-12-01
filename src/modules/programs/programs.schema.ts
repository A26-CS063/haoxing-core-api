import { z } from 'zod';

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
