import { describe, expect, it } from 'vitest';
import {
  cmsUploadBodySchema,
  detectImageMimeFromBuffer,
  siteContentSchema,
  validateUploadedImageFile,
} from '../cms.schema.js';

const validPayload = {
  hero: {
    eyebrow: 'by Haoxing Mandarin Center',
    title: 'Kursus Bahasa Mandarin',
    subtitle: 'Percakapan Real Life China untuk pemula hingga mahir',
    ctaLabel: 'Daftar via WhatsApp',
    highlights: ['Online atau Offline', 'Cocok untuk Pemula'],
    imageUrl: '',
  },
  programs: [
    {
      id: 'level-1-percakapan',
      name: 'Level 1 Percakapan Real Life China',
      description: 'Kelas intensif speaking Mandarin sehari-hari.',
      tag: 'Kelas Hemat',
      priceLabel: 'Rp150.000',
      priceNote: 'per 2 minggu, kuota terbatas',
      features: ['Bukan Mandarin buku'],
    },
  ],
  tutors: [
    {
      id: 'zum',
      name: 'Zum Laoshi',
      mode: 'offline' as const,
      credentials: ['Alumni Sastra Cina'],
    },
  ],
  contact: {
    address: 'Jl. Anyelir No.8, Tulungrejo, Pare, Kampung Inggris',
    whatsapp: '0857-8822-4741',
    instagram: '@haoxingmandarin.center',
  },
};

describe('CMS SiteContent Zod Schema', () => {
  it('should accept a valid full SiteContent document including https:// and relative / imageUrl', () => {
    expect(siteContentSchema.safeParse(validPayload).success).toBe(true);

    expect(
      siteContentSchema.safeParse({
        ...validPayload,
        hero: { ...validPayload.hero, imageUrl: 'https://cdn.haoxing.id/hero.webp' },
      }).success
    ).toBe(true);

    expect(
      siteContentSchema.safeParse({
        ...validPayload,
        hero: { ...validPayload.hero, imageUrl: '/assets/banners/hero-haoxing.png' },
        contact: { ...validPayload.contact, instagram: '' },
      }).success
    ).toBe(true);
  });

  it('should validate all 8 CMS sections (brochures, activities, alumniStories, testimonials, faqs) and new upload sections', () => {
    const fullDoc = siteContentSchema.safeParse({
      ...validPayload,
      brochures: [
        {
          id: 'brosur-1',
          title: 'Brosur 1',
          subtitle: 'Ringkasan',
          imageUrl: 'https://cdn.haoxing.id/b1.webp',
          filename: 'b1.webp',
        },
      ],
      activities: [
        {
          id: 'keg-1',
          title: 'Kelas Speaking',
          caption: 'Latihan harian',
          imageUrl: '/assets/k1.webp',
        },
      ],
      alumniStories: [
        {
          id: 'al-1',
          name: 'Diyah',
          achievement: 'Beasiswa China',
          quote: 'Berani ngobrol langsung',
          coverImageUrl: 'https://cdn.haoxing.id/al.webp',
          slides: ['https://cdn.haoxing.id/s1.webp'],
        },
      ],
      testimonials: [
        {
          id: 't-1',
          name: 'Rina',
          roleOrProgram: 'HSK 2',
          quote: 'Laoshi sabar',
          imageUrl: '',
        },
      ],
      faqs: [
        {
          id: 'faq-1',
          question: 'Cara daftar?',
          answer: 'Hubungi admin via WhatsApp',
        },
      ],
    });
    expect(fullDoc.success).toBe(true);

    const brochureMissingImg = siteContentSchema.safeParse({
      ...validPayload,
      brochures: [{ title: 'Brosur Tanpa Gambar', imageUrl: '' }],
    });
    expect(brochureMissingImg.success).toBe(false);

    expect(cmsUploadBodySchema.parse({ section: 'alumniStories' })).toEqual({
      section: 'alumniStories',
    });
    expect(cmsUploadBodySchema.parse({ section: 'brochures' })).toEqual({ section: 'brochures' });
  });

  it('should reject unsafe hero.imageUrl protocols (http://, javascript:, data:, //)', () => {
    for (const unsafeUrl of [
      'http://example.com/a.png',
      'javascript:alert(1)',
      'DATA:text/html,hi',
      '//evil.example/img.png',
    ]) {
      const parsed = siteContentSchema.safeParse({
        ...validPayload,
        hero: { ...validPayload.hero, imageUrl: unsafeUrl },
      });
      expect(parsed.success).toBe(false);
    }
  });

  it('should reject HTML tags and unknown extra fields across all sections', () => {
    const htmlInHero = siteContentSchema.safeParse({
      ...validPayload,
      hero: { ...validPayload.hero, title: '<script>alert(1)</script>' },
    });
    expect(htmlInHero.success).toBe(false);

    const htmlInProgram = siteContentSchema.safeParse({
      ...validPayload,
      programs: [{ ...validPayload.programs[0], description: '<b>Tebal</b>' }],
    });
    expect(htmlInProgram.success).toBe(false);

    const unknownRootField = siteContentSchema.safeParse({
      ...validPayload,
      unexpectedField: 'nope',
    });
    expect(unknownRootField.success).toBe(false);

    const unknownContactField = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, role: 'admin' },
    });
    expect(unknownContactField.success).toBe(false);
  });

  it('should enforce array count limits, character lengths, tutor mode enum, whatsapp digits, and instagram format', () => {
    const tooManyHighlights = siteContentSchema.safeParse({
      ...validPayload,
      hero: { ...validPayload.hero, highlights: ['1', '2', '3', '4', '5', '6'] },
    });
    expect(tooManyHighlights.success).toBe(false);

    const tooManyPrograms = siteContentSchema.safeParse({
      ...validPayload,
      programs: Array.from({ length: 13 }, (_, idx) => ({
        name: `Program ${idx + 1}`,
      })),
    });
    expect(tooManyPrograms.success).toBe(false);

    const badTutorMode = siteContentSchema.safeParse({
      ...validPayload,
      tutors: [{ name: 'Laoshi Lin', mode: 'hybrid', credentials: [] }],
    });
    expect(badTutorMode.success).toBe(false);

    const shortWhatsapp = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, whatsapp: '0812-345' },
    });
    expect(shortWhatsapp.success).toBe(false);

    const longWhatsapp = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, whatsapp: '08123456789012345' },
    });
    expect(longWhatsapp.success).toBe(false);

    const badInstagram = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, instagram: '@haoxing-center!' },
    });
    expect(badInstagram.success).toBe(false);

    const plainInstagram = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, instagram: 'haoxing_mandarin.1' },
    });
    expect(plainInstagram.success).toBe(true);

    const validTiktok = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, tiktok: '@haoxing.mandarin' },
    });
    expect(validTiktok.success).toBe(true);

    const tooLongTiktok = siteContentSchema.safeParse({
      ...validPayload,
      contact: { ...validPayload.contact, tiktok: 'a'.repeat(41) },
    });
    expect(tooLongTiktok.success).toBe(false);
  });
});

describe('CMS Image Upload Schema & Magic-Byte Validation', () => {
  const validPngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  const validWebpBuffer = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'binary');

  it('should validate upload section body with default hero', () => {
    expect(cmsUploadBodySchema.parse({})).toEqual({ section: 'hero' });
    expect(cmsUploadBodySchema.parse({ section: 'tutors' })).toEqual({ section: 'tutors' });
    expect(cmsUploadBodySchema.safeParse({ section: 'unknown' }).success).toBe(false);
    expect(cmsUploadBodySchema.safeParse({ section: 'hero', extra: 'x' }).success).toBe(false);
  });

  it('should detect and validate valid PNG, JPEG, and WebP buffers', () => {
    expect(detectImageMimeFromBuffer(validPngBuffer)).toBe('image/png');
    expect(detectImageMimeFromBuffer(validJpegBuffer)).toBe('image/jpeg');
    expect(detectImageMimeFromBuffer(validWebpBuffer)).toBe('image/webp');

    expect(validateUploadedImageFile({ mimetype: 'image/png', buffer: validPngBuffer })).toEqual({
      valid: true,
      mimeType: 'image/png',
    });
    expect(validateUploadedImageFile({ mimetype: 'image/jpg', buffer: validJpegBuffer })).toEqual({
      valid: true,
      mimeType: 'image/jpeg',
    });
    expect(validateUploadedImageFile({ mimetype: 'image/webp', buffer: validWebpBuffer })).toEqual({
      valid: true,
      mimeType: 'image/webp',
    });
  });

  it('should reject empty buffers, unsupported MIME types, and spoofed magic bytes', () => {
    expect(
      validateUploadedImageFile({ mimetype: 'image/png', buffer: Buffer.alloc(0) }).valid
    ).toBe(false);
    expect(
      validateUploadedImageFile({
        mimetype: 'image/svg+xml',
        buffer: Buffer.from('<svg></svg>'),
      }).valid
    ).toBe(false);
    expect(
      validateUploadedImageFile({
        mimetype: 'image/jpeg',
        buffer: validPngBuffer,
      }).valid
    ).toBe(false);
    expect(
      validateUploadedImageFile({
        mimetype: 'image/png',
        buffer: Buffer.from('not-an-image'),
      }).valid
    ).toBe(false);
  });
});
