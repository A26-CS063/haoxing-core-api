import { z } from 'zod';

export const PAYMENT_METHODS = ['tunai', 'qris', 'transfer'] as const;
export const PAYMENT_KINDS = ['dp', 'pelunasan'] as const;
export const TRANSACTION_TYPES = ['masuk', 'keluar'] as const;
export const LEDGER_CATEGORIES = [
  'pembayaran_siswa',
  'sewa_studio',
  'internet_listrik',
  'iklan',
  'gaji_pengajar',
  'operasional_lain',
] as const;
export const EXPORT_TYPES = ['ledger', 'payments'] as const;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_REGEX = /^\d{4}$/;

export function isValidIsoDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .optional();

function createEnumSchema<T extends readonly [string, ...string[]]>(
  values: T,
  errorMessage: string
) {
  return z.preprocess(
    (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
    z.enum(values, { message: errorMessage })
  );
}

function createOptionalQueryEnumSchema<T extends readonly [string, ...string[]]>(
  values: T,
  errorMessage: string
) {
  return z.preprocess(
    (val) => {
      if (typeof val === 'string') {
        const trimmed = val.trim().toLowerCase();
        return trimmed === '' ? undefined : trimmed;
      }
      return val;
    },
    z.enum(values, { message: errorMessage }).optional()
  );
}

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

const positiveAmountSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed === '' ? undefined : Number(trimmed);
    }
    return val;
  },
  z
    .number({ message: 'Nominal (amountIdr) wajib berupa angka' })
    .finite('Nominal (amountIdr) tidak valid')
    .positive('Nominal (amountIdr) harus lebih dari 0')
);

const requiredIsoDateSchema = (fieldLabel: string) =>
  z
    .string({ message: `${fieldLabel} wajib diisi` })
    .trim()
    .refine(isValidIsoDate, {
      message: `${fieldLabel} harus menggunakan format YYYY-MM-DD yang valid`,
    });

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

const optionalMonthFilterSchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return val;
}, z.string().regex(MONTH_REGEX, 'Parameter month harus menggunakan format YYYY-MM').optional());

const optionalYearFilterSchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return val;
}, z.string().regex(YEAR_REGEX, 'Parameter year harus menggunakan format YYYY').optional());

const paginationFields = {
  page: z.coerce.number().int().min(1, 'Halaman minimal 1').optional().default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit minimal 1')
    .max(500, 'Limit maksimal 500')
    .optional()
    .default(50),
};

function validateDateRange(
  data: { startDate?: string; endDate?: string },
  ctx: z.RefinementCtx
): void {
  if (data.startDate && data.endDate && data.startDate > data.endDate) {
    ctx.addIssue({
      code: 'custom',
      path: ['startDate'],
      message: 'Tanggal mulai tidak boleh lebih besar dari tanggal akhir',
    });
  }
}

export const createPaymentSchema = z.object({
  registrationId: z
    .string({ message: 'ID registrasi wajib diisi' })
    .trim()
    .min(1, 'ID registrasi wajib diisi'),
  studentId: optionalTrimmedString,
  paidDate: requiredIsoDateSchema('Tanggal bayar').optional(),
  amountIdr: positiveAmountSchema,
  method: createEnumSchema(
    PAYMENT_METHODS,
    'Metode pembayaran harus berupa salah satu dari: tunai, qris, transfer'
  ),
  paymentKind: createEnumSchema(
    PAYMENT_KINDS,
    'Jenis pembayaran harus berupa salah satu dari: dp, pelunasan'
  ),
  description: z.string().trim().min(1, 'Deskripsi tidak boleh kosong').optional(),
});

export const paymentQuerySchema = z
  .object({
    search: optionalTrimmedString,
    registrationId: optionalTrimmedString,
    studentId: optionalTrimmedString,
    method: createOptionalQueryEnumSchema(
      PAYMENT_METHODS,
      'Filter method harus berupa salah satu dari: tunai, qris, transfer'
    ),
    paymentKind: createOptionalQueryEnumSchema(
      PAYMENT_KINDS,
      'Filter paymentKind harus berupa salah satu dari: dp, pelunasan'
    ),
    month: optionalMonthFilterSchema,
    startDate: optionalIsoDateFilterSchema('startDate'),
    endDate: optionalIsoDateFilterSchema('endDate'),
    ...paginationFields,
  })
  .superRefine(validateDateRange);

export const createLedgerSchema = z.object({
  txDate: requiredIsoDateSchema('Tanggal transaksi').optional(),
  txType: createEnumSchema(
    TRANSACTION_TYPES,
    'Tipe transaksi harus berupa salah satu dari: masuk, keluar'
  ),
  category: createEnumSchema(
    LEDGER_CATEGORIES,
    'Kategori kas harus berupa salah satu dari: pembayaran_siswa, sewa_studio, internet_listrik, iklan, gaji_pengajar, operasional_lain'
  ),
  description: z
    .string({ message: 'Deskripsi transaksi wajib diisi' })
    .trim()
    .min(1, 'Deskripsi transaksi wajib diisi'),
  amountIdr: positiveAmountSchema,
});

export const updateLedgerSchema = z
  .object({
    txDate: requiredIsoDateSchema('Tanggal transaksi').optional(),
    txType: createEnumSchema(
      TRANSACTION_TYPES,
      'Tipe transaksi harus berupa salah satu dari: masuk, keluar'
    ).optional(),
    category: createEnumSchema(
      LEDGER_CATEGORIES,
      'Kategori kas harus berupa salah satu dari: pembayaran_siswa, sewa_studio, internet_listrik, iklan, gaji_pengajar, operasional_lain'
    ).optional(),
    description: z.string().trim().min(1, 'Deskripsi transaksi tidak boleh kosong').optional(),
    amountIdr: positiveAmountSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan transaksi kas',
  });

export const ledgerQuerySchema = z
  .object({
    search: optionalTrimmedString,
    txType: createOptionalQueryEnumSchema(
      TRANSACTION_TYPES,
      'Filter txType harus berupa salah satu dari: masuk, keluar'
    ),
    category: createOptionalQueryEnumSchema(
      LEDGER_CATEGORIES,
      'Filter category harus berupa salah satu dari: pembayaran_siswa, sewa_studio, internet_listrik, iklan, gaji_pengajar, operasional_lain'
    ),
    month: optionalMonthFilterSchema,
    startDate: optionalIsoDateFilterSchema('startDate'),
    endDate: optionalIsoDateFilterSchema('endDate'),
    ...paginationFields,
  })
  .superRefine(validateDateRange);

export const createRefundSchema = z.object({
  registrationId: z
    .string({ message: 'ID registrasi wajib diisi' })
    .trim()
    .min(1, 'ID registrasi wajib diisi'),
  studentId: optionalTrimmedString,
  requestDate: requiredIsoDateSchema('Tanggal permintaan').optional(),
  reason: z
    .string({ message: 'Alasan pengajuan refund wajib diisi' })
    .trim()
    .min(1, 'Alasan pengajuan refund wajib diisi'),
  hasAttendedClass: z
    .boolean({ message: 'Status kehadiran kelas harus berupa boolean' })
    .optional(),
  notes: z.string().trim().nullable().optional(),
});

export const updateRefundSchema = z
  .object({
    hasAttendedClass: z
      .boolean({ message: 'Status kehadiran kelas harus berupa boolean' })
      .optional(),
    isEligible: z.boolean({ message: 'Status kelayakan refund harus berupa boolean' }).optional(),
    notes: z.string().trim().nullable().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk pembaruan data refund',
  });

export const refundQuerySchema = z
  .object({
    search: optionalTrimmedString,
    registrationId: optionalTrimmedString,
    studentId: optionalTrimmedString,
    hasAttendedClass: optionalQueryBooleanSchema('hasAttendedClass'),
    isEligible: optionalQueryBooleanSchema('isEligible'),
    startDate: optionalIsoDateFilterSchema('startDate'),
    endDate: optionalIsoDateFilterSchema('endDate'),
    ...paginationFields,
  })
  .superRefine(validateDateRange);

export const financeReportQuerySchema = z
  .object({
    month: optionalMonthFilterSchema,
    year: optionalYearFilterSchema,
    startDate: optionalIsoDateFilterSchema('startDate'),
    endDate: optionalIsoDateFilterSchema('endDate'),
    txType: createOptionalQueryEnumSchema(
      TRANSACTION_TYPES,
      'Filter txType harus berupa salah satu dari: masuk, keluar'
    ),
    category: createOptionalQueryEnumSchema(
      LEDGER_CATEGORIES,
      'Filter category harus berupa salah satu dari: pembayaran_siswa, sewa_studio, internet_listrik, iklan, gaji_pengajar, operasional_lain'
    ),
    exportType: createOptionalQueryEnumSchema(
      EXPORT_TYPES,
      'Parameter exportType harus berupa salah satu dari: ledger, payments'
    ),
  })
  .superRefine(validateDateRange);

export const financeIdParamSchema = z.object({
  id: z.string({ message: 'ID wajib diisi' }).trim().min(1, 'ID wajib diisi'),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type PaymentQueryInput = z.infer<typeof paymentQuerySchema>;
export type CreateLedgerInput = z.infer<typeof createLedgerSchema>;
export type UpdateLedgerInput = z.infer<typeof updateLedgerSchema>;
export type LedgerQueryInput = z.infer<typeof ledgerQuerySchema>;
export type CreateRefundInput = z.infer<typeof createRefundSchema>;
export type UpdateRefundInput = z.infer<typeof updateRefundSchema>;
export type RefundQueryInput = z.infer<typeof refundQuerySchema>;
export type FinanceReportQueryInput = z.infer<typeof financeReportQuerySchema>;
