import { z } from 'zod';
import { isValidIsoDate } from '../finance/finance.schema.js';

export const ASSESSMENT_TYPES = ['pretest_wawancara', 'nilai_akhir_kelas'] as const;
export const ASSESSMENT_TRACKS = ['shuo', 'hsk'] as const;

const SHUO_LEVEL_REGEX = /^shuo\s*([1-5])$/i;
const NUMERIC_SHUO_REGEX = /^[1-5]$/;

export function parseShuoLevelNumber(value: string | number | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1 && value <= 5 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (NUMERIC_SHUO_REGEX.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }
  const match = SHUO_LEVEL_REGEX.exec(trimmed);
  if (match) {
    return Number.parseInt(match[1], 10);
  }
  return null;
}

export function normalizeRequestedLevelLabel(
  value: string | number | undefined,
  track: 'shuo' | 'hsk'
): string {
  if (track === 'shuo') {
    const num = parseShuoLevelNumber(value);
    if (num !== null) {
      return `Shuo ${num}`;
    }
  }
  if (typeof value === 'number') {
    return track === 'shuo' ? `Shuo ${value}` : `HSK ${value}`;
  }
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed || (track === 'hsk' ? 'HSK' : 'Shuo 1');
}

function normalizeRubricAliases(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return raw;
  }
  const src = raw as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  const fieldAliasMap: Array<[string, string[]]> = [
    ['pronunciationScore', ['pelafalan', 'skor_pelafalan']],
    ['fluencyScore', ['kelancaran', 'skor_kelancaran']],
    ['grammarScore', ['tata_bahasa', 'skor_tata_bahasa']],
    ['vocabScore', ['kosakata', 'skor_kosakata']],
    ['toneScore', ['nada', 'skor_nada']],
    ['communicationScore', ['komunikasi', 'skor_komunikasi']],
    ['requestedLevel', ['level_diminta']],
    ['finalLaoshiLevel', ['level_final_laoshi']],
    ['laoshiNotes', ['catatan_laoshi']],
  ];

  for (const [canonical, aliases] of fieldAliasMap) {
    if (out[canonical] === undefined) {
      for (const alias of aliases) {
        if (src[alias] !== undefined) {
          out[canonical] = src[alias];
          break;
        }
      }
    }
  }

  return out;
}

const scoreComponentSchema = (label: string) =>
  z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? undefined : Number(trimmed);
      }
      return val;
    },
    z
      .number({ message: `Skor ${label} wajib berupa angka` })
      .finite(`Skor ${label} tidak valid`)
      .min(0, `Skor ${label} minimal 0`)
      .max(100, `Skor ${label} maksimal 100`)
  );

const optionalScoreComponentSchema = (label: string) => scoreComponentSchema(label).optional();

const requestedLevelRawSchema = z.union([z.string().trim().min(1), z.number().int()], {
  message: 'Level yang diminta wajib diisi',
});

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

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

const optionalQueryAssessmentTypeSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim().toLowerCase();
      return trimmed === '' ? undefined : trimmed;
    }
    return val;
  },
  z
    .enum(ASSESSMENT_TYPES, {
      message: 'Jenis penilaian harus berupa pretest_wawancara atau nilai_akhir_kelas',
    })
    .optional()
);

const rubricFieldsSchema = {
  pronunciationScore: scoreComponentSchema('pelafalan'),
  fluencyScore: scoreComponentSchema('kelancaran'),
  grammarScore: scoreComponentSchema('tata bahasa'),
  vocabScore: scoreComponentSchema('kosakata'),
  toneScore: scoreComponentSchema('nada'),
  communicationScore: scoreComponentSchema('komunikasi'),
};

export const predictLevelSchema = z.preprocess(
  normalizeRubricAliases,
  z.object({
    requestedLevel: requestedLevelRawSchema.refine((val) => parseShuoLevelNumber(val) !== null, {
      message:
        'Level diminta untuk prediksi Shuo harus bernilai 1 sampai 5 (contoh: 3 atau "Shuo 3")',
    }),
    ...rubricFieldsSchema,
  })
);

export const predictHskSchema = z.preprocess(
  normalizeRubricAliases,
  z.object({
    ...rubricFieldsSchema,
  })
);

export const fastApiPredictLevelResponseSchema = z.object({
  level_saran: z.string({ message: 'Field level_saran dari layanan AI tidak valid' }),
  probabilitas: z.record(z.string(), z.number()).default({}),
  nilai_akhir: z.number(),
  kategori: z.string().default(''),
  catatan: z.string().default(''),
  model: z.string().default('Logistic Regression'),
});

const newStudentOnboardingSchema = z.object({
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
  notes: z.string().trim().nullable().optional(),
});

export const createAssessmentSchema = z.preprocess(
  normalizeRubricAliases,
  z
    .object({
      studentId: optionalTrimmedString,
      newStudent: newStudentOnboardingSchema.optional(),
      registrationId: optionalTrimmedString,
      assessmentType: z.enum(ASSESSMENT_TYPES).optional().default('pretest_wawancara'),
      track: z.enum(ASSESSMENT_TRACKS).optional(),
      requestedLevel: requestedLevelRawSchema.optional(),
      evaluatorId: optionalTrimmedString,
      assessmentDate: z
        .string()
        .trim()
        .refine(isValidIsoDate, {
          message: 'Tanggal penilaian harus menggunakan format YYYY-MM-DD yang valid',
        })
        .optional(),
      ...rubricFieldsSchema,
      totalScore: optionalScoreComponentSchema('total'),
      modelSuggestedLevel: z.string().trim().min(1).nullable().optional(),
      confidenceScore: z.number().min(0).max(1).nullable().optional(),
      finalLaoshiLevel: z.string().trim().min(1).nullable().optional(),
      laoshiNotes: z.string().trim().nullable().optional(),
      isValidated: z.boolean().optional(),
      skipAi: z.boolean().optional().default(false),
    })
    .superRefine((data, ctx) => {
      if (!data.studentId && !data.newStudent) {
        ctx.addIssue({
          code: 'custom',
          path: ['studentId'],
          message: 'Wajib mengisi studentId siswa yang ada atau objek newStudent untuk siswa baru',
        });
      }

      if (data.studentId && data.newStudent) {
        ctx.addIssue({
          code: 'custom',
          path: ['newStudent'],
          message: 'Pilih salah satu: isi studentId atau newStudent, bukan keduanya',
        });
      }

      const inferredTrack =
        data.track ??
        (parseShuoLevelNumber(data.requestedLevel) !== null
          ? 'shuo'
          : typeof data.requestedLevel === 'string' &&
              data.requestedLevel.toLowerCase().includes('hsk')
            ? 'hsk'
            : 'shuo');

      if (inferredTrack === 'shuo' && parseShuoLevelNumber(data.requestedLevel) === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['requestedLevel'],
          message:
            'Level diminta wajib bernilai 1 sampai 5 (atau "Shuo 1" s.d. "Shuo 5") untuk jalur Shuo',
        });
      }
    })
);

export const updateAssessmentSchema = z.preprocess(
  normalizeRubricAliases,
  z
    .object({
      track: z.enum(ASSESSMENT_TRACKS).optional(),
      requestedLevel: requestedLevelRawSchema.optional(),
      evaluatorId: z.string().trim().min(1).nullable().optional(),
      assessmentDate: z
        .string()
        .trim()
        .refine(isValidIsoDate, {
          message: 'Tanggal penilaian harus menggunakan format YYYY-MM-DD yang valid',
        })
        .optional(),
      pronunciationScore: optionalScoreComponentSchema('pelafalan'),
      fluencyScore: optionalScoreComponentSchema('kelancaran'),
      grammarScore: optionalScoreComponentSchema('tata bahasa'),
      vocabScore: optionalScoreComponentSchema('kosakata'),
      toneScore: optionalScoreComponentSchema('nada'),
      communicationScore: optionalScoreComponentSchema('komunikasi'),
      totalScore: optionalScoreComponentSchema('total'),
      modelSuggestedLevel: z.string().trim().min(1).nullable().optional(),
      confidenceScore: z.number().min(0).max(1).nullable().optional(),
      finalLaoshiLevel: z.string().trim().min(1).nullable().optional(),
      laoshiNotes: z.string().trim().nullable().optional(),
      isValidated: z.boolean().optional(),
      reEvaluateAi: z.boolean().optional().default(false),
    })
    .refine(
      (data) =>
        Object.entries(data).some(([key, value]) =>
          key === 'reEvaluateAi' ? value === true : value !== undefined
        ),
      {
        message: 'Minimal satu field harus diisi untuk pembaruan data penilaian',
      }
    )
);

export const assessmentQuerySchema = z.object({
  search: optionalTrimmedString,
  studentId: optionalTrimmedString,
  registrationId: optionalTrimmedString,
  assessmentType: optionalQueryAssessmentTypeSchema,
  evaluatorId: optionalTrimmedString,
  isValidated: optionalQueryBooleanSchema('isValidated'),
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(500, 'Limit maksimal 500')
    .optional()
    .default(50),
});

export const assessmentIdParamSchema = z.object({
  id: z.string({ message: 'ID penilaian wajib diisi' }).trim().min(1, 'ID penilaian wajib diisi'),
});

export type PredictLevelInput = z.infer<typeof predictLevelSchema>;
export type PredictHskInput = z.infer<typeof predictHskSchema>;
export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type UpdateAssessmentInput = z.infer<typeof updateAssessmentSchema>;
export type AssessmentQueryInput = z.infer<typeof assessmentQuerySchema>;
