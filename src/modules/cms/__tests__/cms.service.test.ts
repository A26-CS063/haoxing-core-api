import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    siteContent: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

import { prisma } from '../../../config/database.js';
import { CmsService } from '../cms.service.js';

const sampleContent = {
  hero: {
    eyebrow: 'by Haoxing Mandarin Center',
    title: 'Kursus Bahasa Mandarin',
    subtitle: 'Percakapan Real Life China',
    ctaLabel: 'Daftar via WhatsApp',
    highlights: ['Online atau Offline'],
    imageUrl: '',
  },
  programs: [
    {
      id: 'level-1-percakapan',
      name: 'Level 1 Percakapan Real Life China',
      description: 'Cocok untuk pemula',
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

describe('CmsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getContent should return null when main row does not exist', async () => {
    vi.mocked(prisma.siteContent.findUnique).mockResolvedValueOnce(null);

    const result = await CmsService.getContent();

    expect(prisma.siteContent.findUnique).toHaveBeenCalledWith({
      where: { id: 'main' },
      select: { data: true },
    });
    expect(result).toBeNull();
  });

  it('getContent should return saved SiteContent payload when row exists', async () => {
    vi.mocked(prisma.siteContent.findUnique).mockResolvedValueOnce({
      data: sampleContent,
    } as never);

    const result = await CmsService.getContent();
    expect(result).toEqual(sampleContent);
  });

  it('upsertContent should upsert main row with adminUserId and return saved content', async () => {
    vi.mocked(prisma.siteContent.upsert).mockResolvedValueOnce({
      data: sampleContent,
    } as never);

    const result = await CmsService.upsertContent(sampleContent, 'admin-uuid-123');

    expect(prisma.siteContent.upsert).toHaveBeenCalledWith({
      where: { id: 'main' },
      create: {
        id: 'main',
        data: sampleContent,
        updatedBy: 'admin-uuid-123',
      },
      update: {
        data: sampleContent,
        updatedBy: 'admin-uuid-123',
      },
      select: { data: true },
    });
    expect(result).toEqual(sampleContent);
  });
});
