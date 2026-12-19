import { z } from 'zod';

export const MAX_CMS_BODY_BYTES = 500 * 1024;
export const MAX_CMS_IMAGE_BYTES = 4 * 1024 * 1024;
export const ALLOWED_CMS_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const CMS_UPLOAD_SECTIONS = [
  'hero',
  'programs',
  'brochures',
  'tutors',
  'activities',
  'alumniStories',
  'testimonials',
  'general',
] as const;

export type AllowedCmsImageMimeType = (typeof ALLOWED_CMS_IMAGE_MIME_TYPES)[number];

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

export function isValidSafeImageUrl(value: string): boolean {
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

function optionalSafeImageUrl(label: string) {
  return z
    .string({ message: `${label} harus berupa teks` })
    .trim()
    .max(2048, `${label} terlalu panjang`)
    .refine(isPlainText, {
      message: `${label} harus berupa teks biasa, bukan HTML`,
    })
    .refine(isValidSafeImageUrl, {
      message: `${label} harus kosong, diawali https://, atau diawali /`,
    })
    .default('');
}

function requiredSafeImageUrl(label: string) {
  return z
    .string({ message: `${label} wajib diisi` })
    .trim()
    .min(1, `${label} wajib diisi`)
    .max(2048, `${label} terlalu panjang`)
    .refine(isPlainText, {
      message: `${label} harus berupa teks biasa, bukan HTML`,
    })
    .refine(isValidSafeImageUrl, {
      message: `${label} harus diawali https:// atau /`,
    });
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
    imageUrl: optionalSafeImageUrl('URL gambar hero'),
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

const cmsBrochureSchema = z
  .object({
    id: optionalIdField('ID brosur'),
    title: requiredPlainText('Judul brosur', 100),
    subtitle: optionalPlainText('Subjudul brosur', 250),
    imageUrl: requiredSafeImageUrl('URL gambar brosur'),
    filename: optionalPlainText('Nama file brosur', 120),
  })
  .strict();

const cmsTutorSchema = z
  .object({
    id: optionalIdField('ID pengajar'),
    name: requiredPlainText('Nama pengajar', 80),
    role: optionalPlainText('Peran pengajar', 120),
    mode: z.enum(['online', 'offline'], {
      message: 'Mode pengajar hanya boleh bernilai online atau offline',
    }),
    photoUrl: optionalSafeImageUrl('URL foto pengajar'),
    credentials: z
      .array(requiredPlainText('Kredensial pengajar', 120), {
        message: 'Kredensial pengajar harus berupa array teks',
      })
      .max(6, 'Kredensial pengajar maksimal 6 item')
      .default([]),
  })
  .strict();

const cmsActivitySchema = z
  .object({
    id: optionalIdField('ID kegiatan'),
    title: requiredPlainText('Judul kegiatan', 100),
    caption: optionalPlainText('Keterangan kegiatan', 250),
    imageUrl: optionalSafeImageUrl('URL gambar kegiatan'),
  })
  .strict();

const cmsAlumniStorySchema = z
  .object({
    id: optionalIdField('ID cerita alumni'),
    name: requiredPlainText('Nama alumni', 80),
    achievement: optionalPlainText('Pencapaian alumni', 120),
    quote: optionalPlainText('Kutipan alumni', 400),
    coverImageUrl: optionalSafeImageUrl('URL gambar sampul alumni'),
    slides: z
      .array(requiredSafeImageUrl('URL slide alumni'), {
        message: 'Slides alumni harus berupa array URL',
      })
      .max(12, 'Slides alumni maksimal 12 URL')
      .default([]),
  })
  .strict();

const cmsTestimonialSchema = z
  .object({
    id: optionalIdField('ID testimoni'),
    name: requiredPlainText('Nama pemberi testimoni', 80),
    roleOrProgram: optionalPlainText('Peran atau program testimoni', 100),
    quote: optionalPlainText('Isi testimoni', 400),
    imageUrl: optionalSafeImageUrl('URL gambar testimoni'),
  })
  .strict();

const cmsFaqSchema = z
  .object({
    id: optionalIdField('ID FAQ'),
    question: requiredPlainText('Pertanyaan FAQ', 200),
    answer: requiredPlainText('Jawaban FAQ', 1000),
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
    tiktok: optionalPlainText('Akun TikTok', 40),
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
    brochures: z
      .array(cmsBrochureSchema, {
        message: 'Daftar brosur harus berupa array',
      })
      .max(12, 'Daftar brosur maksimal 12 item')
      .default([]),
    tutors: z
      .array(cmsTutorSchema, {
        message: 'Daftar pengajar harus berupa array',
      })
      .max(24, 'Daftar pengajar maksimal 24 item')
      .default([]),
    activities: z
      .array(cmsActivitySchema, {
        message: 'Daftar kegiatan harus berupa array',
      })
      .max(24, 'Daftar kegiatan maksimal 24 item')
      .default([]),
    alumniStories: z
      .array(cmsAlumniStorySchema, {
        message: 'Daftar cerita alumni harus berupa array',
      })
      .max(12, 'Daftar cerita alumni maksimal 12 item')
      .default([]),
    testimonials: z
      .array(cmsTestimonialSchema, {
        message: 'Daftar testimoni harus berupa array',
      })
      .max(24, 'Daftar testimoni maksimal 24 item')
      .default([]),
    faqs: z
      .array(cmsFaqSchema, {
        message: 'Daftar FAQ harus berupa array',
      })
      .max(20, 'Daftar FAQ maksimal 20 item')
      .default([]),
    contact: contactSchema,
  })
  .strict();

export type SiteContentInput = z.infer<typeof siteContentSchema>;

export const cmsUploadBodySchema = z
  .object({
    section: z
      .enum(CMS_UPLOAD_SECTIONS, {
        message:
          'Section upload hanya boleh bernilai hero, programs, brochures, tutors, activities, alumniStories, testimonials, atau general',
      })
      .default('hero'),
  })
  .strict();

export type CmsUploadBodyInput = z.infer<typeof cmsUploadBodySchema>;

export const cmsDeleteImageSchema = z
  .object({
    publicId: z.string().trim().min(1, 'publicId tidak boleh kosong').optional(),
    imageUrl: z.string().trim().min(1, 'imageUrl tidak boleh kosong').optional(),
  })
  .refine((data) => Boolean(data.publicId || data.imageUrl), {
    message: 'Wajib mengisi publicId atau imageUrl gambar yang akan dihapus',
  });

export type CmsDeleteImageInput = z.infer<typeof cmsDeleteImageSchema>;

export function normalizeImageMimeType(mimeType: string): string {
  const lower = mimeType.toLowerCase().trim();
  return lower === 'image/jpg' ? 'image/jpeg' : lower;
}

export function detectImageMimeFromBuffer(buffer: Buffer): AllowedCmsImageMimeType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export function validateUploadedImageFile(file: {
  mimetype: string;
  buffer: Buffer;
}): { valid: true; mimeType: AllowedCmsImageMimeType } | { valid: false; message: string } {
  if (file.buffer.length === 0) {
    return {
      valid: false,
      message: 'File gambar tidak boleh kosong',
    };
  }

  const normalizedMime = normalizeImageMimeType(file.mimetype);
  if (!ALLOWED_CMS_IMAGE_MIME_TYPES.includes(normalizedMime as AllowedCmsImageMimeType)) {
    return {
      valid: false,
      message: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP',
    };
  }

  const detectedMime = detectImageMimeFromBuffer(file.buffer);
  if (!detectedMime || detectedMime !== normalizedMime) {
    return {
      valid: false,
      message: 'Isi file gambar tidak valid atau tidak sesuai dengan format JPG, PNG, atau WebP',
    };
  }

  return {
    valid: true,
    mimeType: detectedMime,
  };
}
