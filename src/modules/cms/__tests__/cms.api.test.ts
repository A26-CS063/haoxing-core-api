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

import app from '../../../app.js';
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

  it('PUT /api/v1/cms/content should reject unauthenticated (401) and pemilik (403)', async () => {
    const noAuthRes = await request(app).put('/api/v1/cms/content').send(validSiteContent);
    expect(noAuthRes.status).toBe(401);

    const pemilikRes = await request(app)
      .put('/api/v1/cms/content')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send(validSiteContent);
    expect(pemilikRes.status).toBe(403);
  });

  it('PUT /api/v1/cms/content should return 400 on validation errors and 413 when body exceeds 100 KB', async () => {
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
        subtitle: 'A'.repeat(110 * 1024),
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
});
