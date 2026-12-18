import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env.js';

vi.mock('../../../config/database.js', () => ({
  prisma: {
    faqHistory: {
      create: vi.fn(),
      count: vi.fn(),
      aggregate: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../../../config/redis.js', () => ({
  redisClient: null,
  isRedisConnected: false,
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

const sampleUuid = '550e8400-e29b-41d4-a716-446655440000';

describe('FAQ Gen AI Proxy & History API Endpoints', () => {
  const originalFetch = globalThis.fetch;
  const originalAiUrl = env.AI_SERVICE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    env.AI_SERVICE_URL = 'https://ai.example.test';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.AI_SERVICE_URL = originalAiUrl;
  });

  it('POST /api/v1/public/faq should proxy Gen AI without auth, persist result, and handle failures clearly', async () => {
    const badInput = await request(app).post('/api/v1/public/faq').send({ pertanyaan: 'ab' });
    expect(badInput.status).toBe(400);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        jawaban: 'Halo, kelas HSK 1 tersedia offline & online.',
        sumber: ['## Informasi kelas'],
        mode: 'generative',
      }),
    }) as unknown as typeof fetch;

    vi.mocked(prisma.faqHistory.create).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'halo mau tanya kelas nih',
      answer: 'Halo, kelas HSK 1 tersedia offline & online.',
      sources: ['## Informasi kelas'],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 410,
      clientIp: '::ffff:127.0.0.1',
      requestedById: null,
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);

    const okRes = await request(app)
      .post('/api/v1/public/faq')
      .send({ pertanyaan: 'halo mau tanya kelas nih' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.faqId).toBe(sampleUuid);
    expect(okRes.body.data.jawaban).toContain('HSK 1');

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    globalThis.fetch = vi.fn().mockRejectedValue(abortErr) as unknown as typeof fetch;
    vi.mocked(prisma.faqHistory.create).mockResolvedValueOnce({
      faqId: sampleUuid,
    } as never);

    const timeoutRes = await request(app)
      .post('/api/v1/public/faq')
      .send({ pertanyaan: 'cek timeout layanan' });
    expect(timeoutRes.status).toBe(504);
    expect(timeoutRes.body.success).toBe(false);
    expect(timeoutRes.body.data.status).toBe('failed');
  });

  it('Protected /api/v1/faq endpoints should enforce auth, RBAC, and history CRUD', async () => {
    const unauth = await request(app).get('/api/v1/faq/history');
    expect(unauth.status).toBe(401);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        jawaban: 'Jawaban admin test',
        sumber: [],
        mode: 'generative',
      }),
    }) as unknown as typeof fetch;
    vi.mocked(prisma.faqHistory.create).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'tanya admin',
      answer: 'Jawaban admin test',
      sources: [],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 200,
      clientIp: '::ffff:127.0.0.1',
      requestedById: 'pemilik-uuid-456',
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);

    const pemilikAsk = await request(app)
      .post('/api/v1/faq')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({ pertanyaan: 'tanya admin' });
    expect(pemilikAsk.status).toBe(200);

    const badFilter = await request(app)
      .get('/api/v1/faq/history?status=unknown')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(badFilter.status).toBe(400);

    vi.mocked(prisma.faqHistory.count).mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    vi.mocked(prisma.faqHistory.aggregate).mockResolvedValueOnce({
      _avg: { responseTimeMs: 3610 },
    } as never);
    vi.mocked(prisma.faqHistory.findMany).mockResolvedValueOnce([
      {
        faqId: sampleUuid,
        question: 'tanya admin',
        answer: 'Jawaban admin test',
        sources: [],
        mode: 'generative',
        status: 'success',
        errorMessage: null,
        responseTimeMs: 3610,
        clientIp: '127.0.0.1',
        requestedById: 'pemilik-uuid-456',
        requestedBy: { email: 'pemilik@haoxing.id' },
        createdAt: new Date('2026-12-04T13:52:03.000Z'),
      } as never,
    ]);

    const historyList = await request(app)
      .get('/api/v1/faq/history')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(historyList.status).toBe(200);
    expect(historyList.body.data.summary.averageResponseTimeMs).toBe(3610);

    const invalidUuid = await request(app)
      .get('/api/v1/faq/history/invalid-id')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(invalidUuid.status).toBe(400);

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce(null);
    const detailMissing = await request(app)
      .get(`/api/v1/faq/history/${sampleUuid}`)
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailMissing.status).toBe(404);

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'tanya admin',
      answer: 'Jawaban admin test',
      sources: [],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 3610,
      clientIp: '127.0.0.1',
      requestedById: 'pemilik-uuid-456',
      requestedBy: { email: 'pemilik@haoxing.id' },
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);
    const detailOk = await request(app)
      .get(`/api/v1/faq/history/${sampleUuid}`)
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(detailOk.status).toBe(200);

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'tanya admin',
      answer: 'Jawaban admin test',
      sources: [],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 3610,
      clientIp: '127.0.0.1',
      requestedById: 'pemilik-uuid-456',
      requestedBy: { email: 'pemilik@haoxing.id' },
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);
    vi.mocked(prisma.faqHistory.delete).mockResolvedValueOnce({} as never);
    const pemilikDelete = await request(app)
      .delete(`/api/v1/faq/history/${sampleUuid}`)
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(pemilikDelete.status).toBe(200);

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'tanya admin',
      answer: 'Jawaban admin test',
      sources: [],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 3610,
      clientIp: '127.0.0.1',
      requestedById: 'pemilik-uuid-456',
      requestedBy: { email: 'pemilik@haoxing.id' },
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);
    vi.mocked(prisma.faqHistory.delete).mockResolvedValueOnce({} as never);
    const adminDelete = await request(app)
      .delete(`/api/v1/faq/history/${sampleUuid}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDelete.status).toBe(200);
  });
});
