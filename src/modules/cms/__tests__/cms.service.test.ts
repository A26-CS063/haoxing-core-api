import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    siteContent: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

vi.mock('../../../config/cloudinary.js', () => ({
  isCloudinaryConfigured: vi.fn(),
  getCloudinaryUploadFolder: vi.fn((section: string) => `haoxing/cms/${section}`),
  uploadImageBufferToCloudinary: vi.fn(),
  deleteImageFromCloudinary: vi.fn(),
}));

import {
  deleteImageFromCloudinary,
  isCloudinaryConfigured,
  uploadImageBufferToCloudinary,
} from '../../../config/cloudinary.js';
import { prisma } from '../../../config/database.js';
import { CmsService, CmsUploadError } from '../cms.service.js';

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
      role: 'Alumni Sastra Cina',
      mode: 'offline' as const,
      photoUrl: '',
      credentials: ['Alumni Sastra Cina'],
    },
  ],
  brochures: [],
  activities: [],
  alumniStories: [],
  testimonials: [],
  faqs: [],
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

  it('uploadImage should throw 503 CmsUploadError when Cloudinary is not configured', async () => {
    vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(false);

    await expect(CmsService.uploadImage(Buffer.from('abc'), 'hero')).rejects.toMatchObject({
      name: 'CmsUploadError',
      statusCode: 503,
    } satisfies Partial<CmsUploadError>);
  });

  it('uploadImage should upload buffer to Cloudinary folder and return metadata', async () => {
    const uploaded = {
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/img.png',
      url: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/img.png',
      publicId: 'haoxing/cms/hero/img',
      format: 'png',
      bytes: 1234,
      width: 800,
      height: 600,
    };
    vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
    vi.mocked(uploadImageBufferToCloudinary).mockResolvedValueOnce(uploaded);

    const buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    const result = await CmsService.uploadImage(buffer, 'hero');

    expect(uploadImageBufferToCloudinary).toHaveBeenCalledWith(buffer, {
      folder: 'haoxing/cms/hero',
    });
    expect(result).toEqual(uploaded);
  });

  it('uploadImage should throw 502 CmsUploadError when Cloudinary upload fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
    vi.mocked(uploadImageBufferToCloudinary).mockRejectedValueOnce(new Error('Network down'));

    await expect(CmsService.uploadImage(Buffer.from('abc'), 'general')).rejects.toMatchObject({
      name: 'CmsUploadError',
      statusCode: 502,
    } satisfies Partial<CmsUploadError>);

    consoleSpy.mockRestore();
  });

  it('deleteImage should extract publicId from Cloudinary URL and delete image', async () => {
    vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
    vi.mocked(deleteImageFromCloudinary).mockResolvedValueOnce(true);

    const res = await CmsService.deleteImage({
      imageUrl:
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v12345/haoxing/cms/hero/banner.webp',
    });

    expect(deleteImageFromCloudinary).toHaveBeenCalledWith('haoxing/cms/hero/banner');
    expect(res).toEqual({ deleted: true, publicId: 'haoxing/cms/hero/banner' });
  });
});
