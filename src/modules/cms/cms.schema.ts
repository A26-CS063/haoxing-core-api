import { z } from 'zod';

export const MAX_CMS_BODY_BYTES = 100 * 1024;

const HTML_TAG_REGEX = /<\/?[a-zA-Z][^>]*>/;
const INSTAGRAM_HANDLE_REGEX = /^@?[a-zA-Z0-9._]{1,30}$/;

function isPlainText(value: string): boolean {
  return !HTML_TAG_REGEX.test(value);
}

function requiredPlainText(label: string, max: number) {
  return z
    .string({ message: `${label} wajib diisi` })
    .trim()
    .min(1, `${label} wajib diisi`)
    .max(max, `${label} maksimal ${max} karakter`)
    .refine(isPlainText, {
      message: `${label} harus berupa teks biasa, bukan HTML`,
    });
}

function optionalPlainText(label: string, max: number) {
  return z
    .string({ message: `${label} harus berupa teks` })
    .trim()
    .max(max, `${label} maksimal ${max} karakter`)
    .refine(isPlainText, {
      message: `${label} harus berupa teks biasa, bukan HTML`,
    })
    .default('');
}

function optionalIdField(label: string) {
  return z
    .string({ message: `${label} harus berupa teks` })
    .trim()
    .min(1, `${label} tidak boleh kosong`)
    .max(80, `${label} maksimal 80 karakter`)
    .refine(isPlainText, {
      message: `${label} harus berupa teks biasa, bukan HTML`,
    })
    .optional();
}

function isValidSafeImageUrl(value: string): boolean {
  if (value === '') {
    return true;
  }

  const lower = value.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('http://') ||
    value.startsWith('//')
  ) {
    return false;
  }

  return lower.startsWith('https://') || value.startsWith('/');
}

const heroSchema = z
  .object({
    eyebrow: optionalPlainText('Eyebrow hero', 80),
    title: requiredPlainText('Judul hero', 80),
    subtitle: optionalPlainText('Subjudul hero', 400),
    ctaLabel: optionalPlainText('Label CTA hero', 40),
    highlights: z
      .array(requiredPlainText('Item highlight hero', 40), {
        message: 'Highlights hero harus berupa array teks',
      })
      .max(5, 'Highlights hero maksimal 5 item')
      .default([]),
    imageUrl: z
      .string({ message: 'URL gambar hero harus berupa teks' })
      .trim()
      .max(2048, 'URL gambar hero terlalu panjang')
      .refine(isPlainText, {
        message: 'URL gambar hero harus berupa teks biasa, bukan HTML',
      })
      .refine(isValidSafeImageUrl, {
        message: 'URL gambar hero harus kosong, diawali https://, atau diawali /',
      })
      .default(''),
  })
  .strict();

const cmsProgramSchema = z
  .object({
    id: optionalIdField('ID program'),
    name: requiredPlainText('Nama program', 80),
    description: optionalPlainText('Deskripsi program', 300),
    tag: optionalPlainText('Tag program', 30),
    priceLabel: optionalPlainText('Label harga program', 40),
    priceNote: optionalPlainText('Catatan harga program', 80),
    features: z
      .array(requiredPlainText('Item fitur program', 120), {
        message: 'Fitur program harus berupa array teks',
      })
      .max(10, 'Fitur program maksimal 10 item')
      .default([]),
  })
  .strict();

const cmsTutorSchema = z
  .object({
    id: optionalIdField('ID pengajar'),
    name: requiredPlainText('Nama pengajar', 80),
    mode: z.enum(['online', 'offline'], {
      message: 'Mode pengajar hanya boleh bernilai online atau offline',
    }),
    credentials: z
      .array(requiredPlainText('Kredensial pengajar', 120), {
        message: 'Kredensial pengajar harus berupa array teks',
      })
      .max(6, 'Kredensial pengajar maksimal 6 item')
      .default([]),
  })
  .strict();

const contactSchema = z
  .object({
    address: optionalPlainText('Alamat kontak', 300),
    whatsapp: z
      .string({ message: 'Nomor WhatsApp wajib diisi' })
      .trim()
      .max(30, 'Nomor WhatsApp terlalu panjang')
      .refine(isPlainText, {
        message: 'Nomor WhatsApp harus berupa teks biasa, bukan HTML',
      })
      .refine(
        (val) => {
          const digits = val.replace(/\D/g, '');
          return digits.length >= 9 && digits.length <= 15;
        },
        {
          message: 'Nomor WhatsApp wajib berisi 9 sampai 15 digit angka',
        }
      ),
    instagram: z
      .string({ message: 'Akun Instagram harus berupa teks' })
      .trim()
      .refine(isPlainText, {
        message: 'Akun Instagram harus berupa teks biasa, bukan HTML',
      })
      .refine((val) => val === '' || INSTAGRAM_HANDLE_REGEX.test(val), {
        message:
          'Instagram harus kosong, @nama, atau nama (huruf, angka, titik, garis bawah, maksimal 30 karakter)',
      })
      .default(''),
  })
  .strict();

export const siteContentSchema = z
  .object({
    hero: heroSchema,
    programs: z
      .array(cmsProgramSchema, {
        message: 'Daftar program harus berupa array',
      })
      .max(12, 'Daftar program maksimal 12 item')
      .default([]),
    tutors: z
      .array(cmsTutorSchema, {
        message: 'Daftar pengajar harus berupa array',
      })
      .max(24, 'Daftar pengajar maksimal 24 item')
      .default([]),
    contact: contactSchema,
  })
  .strict();

export type SiteContentInput = z.infer<typeof siteContentSchema>;
