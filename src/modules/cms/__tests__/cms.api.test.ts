import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    siteContent: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../../../config/redis.js', () => ({
  redisClient: null,
  isRedisConnected: false,
  CacheService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
    del: vi.fn().mockResolvedValue(undefined),
    getVersion: vi.fn().mockResolvedValue(1),
    bumpVersion: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../../../config/cloudinary.js', () => ({
  isCloudinaryConfigured: vi.fn(),
  getCloudinaryUploadFolder: vi.fn((section: string) => `haoxing/cms/${section}`),
  uploadImageBufferToCloudinary: vi.fn(),
  deleteImageFromCloudinary: vi.fn(),
}));

import app from '../../../app.js';
import {
  deleteImageFromCloudinary,
  isCloudinaryConfigured,
  uploadImageBufferToCloudinary,
} from '../../../config/cloudinary.js';
import { prisma } from '../../../config/database.js';

const adminToken = jwt.sign(
  { userId: 'admin-uuid-123', email: 'admin@haoxing.id', role: 'admin' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const pemilikToken = jwt.sign(
  { userId: 'pemilik-uuid-456', email: 'pemilik@haoxing.id', role: 'pemilik' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const laoshiToken = jwt.sign(
  { userId: 'laoshi-uuid-789', email: 'laoshi@haoxing.id', role: 'laoshi' },
  env.JWT_SECRET,
  { expiresIn: '1d' }
);

const validSiteContent = {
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

describe('CMS Public & Admin Endpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET /api/v1/cms/content should be public, return Cache-Control header, and return null when empty', async () => {
    vi.mocked(prisma.siteContent.findUnique).mockResolvedValueOnce(null);

    const emptyRes = await request(app).get('/api/v1/cms/content');
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.headers['cache-control']).toBe('public, max-age=60');
    expect(emptyRes.body).toEqual({
      success: true,
      message: 'Isi website berhasil diambil',
      data: null,
    });

    vi.mocked(prisma.siteContent.findUnique).mockResolvedValueOnce({
      data: validSiteContent,
    } as never);

    const savedRes = await request(app).get('/api/v1/cms/content');
    expect(savedRes.status).toBe(200);
    expect(savedRes.body.data).toEqual(validSiteContent);
  });

  it('PUT /api/v1/cms/content should reject unauthenticated (401) and laoshi (403), and allow pemilik', async () => {
    const noAuthRes = await request(app).put('/api/v1/cms/content').send(validSiteContent);
    expect(noAuthRes.status).toBe(401);

    const laoshiRes = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${laoshiToken}`)
      .send(validSiteContent);
    expect(laoshiRes.status).toBe(403);

    vi.mocked(prisma.siteContent.upsert).mockResolvedValueOnce({
      data: validSiteContent,
    } as never);
    const pemilikRes = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send(validSiteContent);
    expect(pemilikRes.status).toBe(200);
  });

  it('PUT /api/v1/cms/content should return 400 on validation errors and 413 when body exceeds 500 KB', async () => {
    const badImageRes = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validSiteContent,
        hero: { ...validSiteContent.hero, imageUrl: 'javascript:alert(1)' },
      });
    expect(badImageRes.status).toBe(400);
    expect(badImageRes.body.success).toBe(false);
    expect(badImageRes.body.message).toContain('Validasi isi website gagal');
    expect(Array.isArray(badImageRes.body.errors)).toBe(true);

    const oversizedPayload = {
      ...validSiteContent,
      hero: {
        ...validSiteContent.hero,
        subtitle: 'A'.repeat(510 * 1024),
      },
    };
    const oversizedRes = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(oversizedPayload);
    expect(oversizedRes.status).toBe(413);
    expect(oversizedRes.body.success).toBe(false);
  });

  it('PUT /api/v1/cms/content should upsert SiteContent and return 200 when admin sends valid payload', async () => {
    vi.mocked(prisma.siteContent.upsert).mockResolvedValueOnce({
      data: validSiteContent,
    } as never);

    const res = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validSiteContent);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: 'Isi website berhasil disimpan',
      data: validSiteContent,
    });
  });

  describe('POST /api/v1/cms/upload', () => {
    const validPngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

    it('should reject unauthenticated (401) and laoshi (403), and allow pemilik', async () => {
      const noAuthRes = await request(app).post('/api/v1/cms/upload');
      expect(noAuthRes.status).toBe(401);

      const laoshiRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${laoshiToken}`)
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(laoshiRes.status).toBe(403);

      vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
      vi.mocked(uploadImageBufferToCloudinary).mockResolvedValueOnce({
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/pemilik.png',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/pemilik.png',
        publicId: 'haoxing/cms/hero/pemilik',
        width: 1200,
        height: 800,
        format: 'png',
        bytes: 9,
      });
      const pemilikRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${pemilikToken}`)
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(pemilikRes.status).toBe(201);
    });

    it('should return 400 when image is missing, field name is wrong, format is invalid, or magic bytes mismatch', async () => {
      const missingRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(400);

      const wrongFieldRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(wrongFieldRes.status).toBe(400);

      const svgRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', Buffer.from('<svg></svg>'), {
          filename: 'bad.svg',
          contentType: 'image/svg+xml',
        });
      expect(svgRes.status).toBe(400);

      const spoofedRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', Buffer.from('not-really-png'), {
          filename: 'fake.png',
          contentType: 'image/png',
        });
      expect(spoofedRes.status).toBe(400);

      const badSectionRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('section', 'invalid-section')
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(badSectionRes.status).toBe(400);

      const multiFileRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', validPngBytes, { filename: 'banner1.png', contentType: 'image/png' })
        .attach('image', validPngBytes, { filename: 'banner2.png', contentType: 'image/png' });
      expect(multiFileRes.status).toBe(400);

      const badMultipartRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'multipart/form-data')
        .send('not-valid-multipart');
      expect(badMultipartRes.status).toBe(400);
    });

    it('should return 413 when image exceeds 4 MB', async () => {
      const oversizedImage = Buffer.concat([validPngBytes, Buffer.alloc(4 * 1024 * 1024 + 100)]);

      const res = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', oversizedImage, { filename: 'huge.png', contentType: 'image/png' });

      expect(res.status).toBe(413);
      expect(res.body.success).toBe(false);
    });

    it('should return 503 when Cloudinary is not configured and 502 when upload fails', async () => {
      vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(false);
      const unconfiguredRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(unconfiguredRes.status).toBe(503);

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
      vi.mocked(uploadImageBufferToCloudinary).mockRejectedValueOnce(new Error('Upstream error'));
      const failedRes = await request(app)
        .post('/api/v1/cms/upload')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });
      expect(failedRes.status).toBe(502);
      consoleSpy.mockRestore();
    });

    it('should return 201 and Cloudinary URL on /api/v1/cms/image and /upload, and support DELETE /image', async () => {
      const uploadedResult = {
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/banner.png',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/haoxing/cms/hero/banner.png',
        publicId: 'haoxing/cms/hero/banner',
        format: 'png',
        bytes: validPngBytes.length,
        width: 1200,
        height: 630,
      };
      vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
      vi.mocked(uploadImageBufferToCloudinary).mockResolvedValueOnce(uploadedResult);

      const res = await request(app)
        .post('/api/v1/cms/image')
        .set('Authorization', `Bearer ${adminToken}`)
        .field('section', 'hero')
        .attach('image', validPngBytes, { filename: 'banner.png', contentType: 'image/png' });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        success: true,
        message: 'Gambar berhasil diunggah',
        data: uploadedResult,
      });

      vi.mocked(isCloudinaryConfigured).mockReturnValueOnce(true);
      vi.mocked(deleteImageFromCloudinary).mockResolvedValueOnce(true);
      const delRes = await request(app)
        .delete('/api/v1/cms/image')
        .set('Authorization', `Bearer ${pemilikToken}`)
        .send({ publicId: 'haoxing/cms/hero/banner' });
      expect(delRes.status).toBe(200);
      expect(delRes.body.data).toEqual({
        deleted: true,
        publicId: 'haoxing/cms/hero/banner',
      });
    });
  });
});
