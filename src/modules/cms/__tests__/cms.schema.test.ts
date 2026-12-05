import { describe, expect, it } from 'vitest';
import { siteContentSchema } from '../cms.schema.js';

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
  });
});
