import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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
  },
}));

import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { FaqAskFailedError, FaqService } from '../faq.service.js';

const sampleUuid = '550e8400-e29b-41d4-a716-446655440000';

describe('FaqService & FaqAiClient', () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = env.AI_SERVICE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    env.AI_SERVICE_URL = 'https://haoxing-ai-service.fastapicloud.dev';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.AI_SERVICE_URL = originalUrl;
  });

  it('should forward FAQ question to FastAPI and persist successful history in database', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        jawaban: 'Halo, tersedia kelas HSK 1 online dan offline.',
        sumber: ['## Jadwal dan durasi kelas | Kuota maksimal 15 orang per kelas'],
        mode: 'generative',
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    vi.mocked(prisma.faqHistory.create).mockResolvedValue({
      faqId: sampleUuid,
      question: 'halo mau tanya kelas',
      answer: 'Halo, tersedia kelas HSK 1 online dan offline.',
      sources: ['## Jadwal dan durasi kelas | Kuota maksimal 15 orang per kelas'],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 320,
      clientIp: '127.0.0.1',
      requestedById: 'admin-1',
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);

    const result = await FaqService.askFaq(
      { pertanyaan: 'halo mau tanya kelas' },
      { clientIp: '127.0.0.1', requestedById: 'admin-1' }
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'https://haoxing-ai-service.fastapicloud.dev/api/v1/faq',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ pertanyaan: 'halo mau tanya kelas' }),
      })
    );
    expect(result.faqId).toBe(sampleUuid);
    expect(result.jawaban).toContain('HSK 1');
    expect(result.mode).toBe('generative');
    expect(prisma.faqHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          question: 'halo mau tanya kelas',
          status: 'success',
        }),
      })
    );
  });

  it('should retry once on transient failure and succeed when second attempt responds', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';

    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(abortErr)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          jawaban: 'Berhasil setelah coba ulang.',
          sumber: ['## Jadwal kelas'],
          mode: 'generative',
        }),
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    vi.mocked(prisma.faqHistory.create).mockResolvedValue({
      faqId: sampleUuid,
      question: 'cold start check',
      answer: 'Berhasil setelah coba ulang.',
      sources: ['## Jadwal kelas'],
      mode: 'generative',
      status: 'success',
      errorMessage: null,
      responseTimeMs: 900,
      clientIp: null,
      requestedById: null,
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);

    const result = await FaqService.askFaq({ pertanyaan: 'cold start check' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.jawaban).toBe('Berhasil setelah coba ulang.');
    expect(result.status).toBe('success');
  });

  it('should persist failed history log and return clear error codes on HTTP 422, 500, timeout, and network failures', async () => {
    vi.mocked(prisma.faqHistory.create).mockResolvedValue({
      faqId: sampleUuid,
    } as never);

    // 1. Upstream HTTP 422 (must NOT retry)
    const fetch422 = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      text: async () => '{"detail":[{"msg":"field required"}]}',
    });
    globalThis.fetch = fetch422 as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek error 422' })).rejects.toMatchObject({
      statusCode: 502,
      faqId: sampleUuid,
    });
    expect(fetch422).toHaveBeenCalledTimes(1);

    // 2. Upstream HTTP 500 (retries once -> 2 calls)
    const fetch500 = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    });
    globalThis.fetch = fetch500 as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek error 500' })).rejects.toMatchObject({
      statusCode: 502,
    });
    expect(fetch500).toHaveBeenCalledTimes(2);

    // 3. Invalid JSON body
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    }) as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek bad json' })).rejects.toMatchObject({
      statusCode: 502,
    });

    // 4. Schema mismatch from upstream
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ unexpected: true }),
    }) as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek bad schema' })).rejects.toMatchObject({
      statusCode: 502,
    });

    // 5. Timeout (AbortError) retries once -> 2 calls -> 504
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    const fetchTimeout = vi.fn().mockRejectedValue(abortErr);
    globalThis.fetch = fetchTimeout as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek timeout' })).rejects.toMatchObject({
      statusCode: 504,
    });
    expect(fetchTimeout).toHaveBeenCalledTimes(2);

    // 6. Network down -> 503
    globalThis.fetch = vi
      .fn()
      .mockRejectedValue(new TypeError('fetch failed')) as unknown as typeof fetch;
    await expect(FaqService.askFaq({ pertanyaan: 'cek offline' })).rejects.toBeInstanceOf(
      FaqAskFailedError
    );

    // 7. Missing AI_SERVICE_URL -> 503 (must NOT call fetch)
    const fetchUnconfigured = vi.fn();
    globalThis.fetch = fetchUnconfigured as unknown as typeof fetch;
    env.AI_SERVICE_URL = '';
    await expect(FaqService.askFaq({ pertanyaan: 'cek unconfigured' })).rejects.toMatchObject({
      statusCode: 503,
    });
    expect(fetchUnconfigured).not.toHaveBeenCalled();
  });

  it('should list, get by id, and delete FAQ histories cleanly', async () => {
    vi.mocked(prisma.faqHistory.count).mockResolvedValueOnce(4).mockResolvedValueOnce(3);
    vi.mocked(prisma.faqHistory.aggregate).mockResolvedValue({
      _avg: { responseTimeMs: 2450.4 },
    } as never);
    vi.mocked(prisma.faqHistory.findMany).mockResolvedValue([
      {
        faqId: sampleUuid,
        question: 'Berapa biaya HSK 1?',
        answer: 'Rp750.000',
        sources: ['## Program HSK 1'],
        mode: 'generative',
        status: 'success',
        errorMessage: null,
        responseTimeMs: 2450,
        clientIp: '127.0.0.1',
        requestedById: null,
        requestedBy: null,
        createdAt: new Date('2026-12-04T13:52:03.000Z'),
      } as never,
    ]);

    const list = await FaqService.getFaqHistories({
      search: 'HSK',
      status: 'success',
      mode: 'generative',
      startDate: '2026-12-01',
      endDate: '2026-12-04',
      page: 1,
      limit: 50,
    });
    expect(list.summary).toEqual({
      total: 4,
      successCount: 3,
      failedCount: 1,
      averageResponseTimeMs: 2450,
    });
    expect(list.histories[0].sumber).toEqual(['## Program HSK 1']);

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce(null);
    expect(await FaqService.getFaqHistoryById(sampleUuid)).toBeNull();

    vi.mocked(prisma.faqHistory.findUnique).mockResolvedValueOnce({
      faqId: sampleUuid,
      question: 'Test',
      answer: null,
      sources: null,
      mode: null,
      status: 'failed',
      errorMessage: 'Timeout',
      responseTimeMs: 8500,
      clientIp: null,
      requestedById: null,
      requestedBy: { email: 'admin@haoxing.id' },
      createdAt: new Date('2026-12-04T13:52:03.000Z'),
    } as never);
    vi.mocked(prisma.faqHistory.delete).mockResolvedValue({} as never);
    const deleted = await FaqService.deleteFaqHistory(sampleUuid);
    expect(deleted?.requestedByEmail).toBe('admin@haoxing.id');
    expect(deleted?.status).toBe('failed');
  });
});
