import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '../../../config/env.js';

const txMock = {
  student: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  registration: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  teacher: {
    findUnique: vi.fn(),
  },
  assessment: {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
};

vi.mock('../../../config/database.js', () => ({
  prisma: {
    $transaction: vi.fn(async (callback: (tx: typeof txMock) => Promise<unknown>) =>
      callback(txMock)
    ),
    assessment: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    teacher: {
      findUnique: vi.fn(),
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

const sampleRow = {
  assessmentId: 'A0823',
  studentId: 'HX-26001',
  registrationId: null,
  assessmentType: 'pretest_wawancara',
  requestedLevel: 'Shuo 3',
  evaluatorId: 'L01',
  assessmentDate: new Date('2026-12-05T00:00:00.000Z'),
  pronunciationScore: 85,
  fluencyScore: 82,
  grammarScore: 80,
  vocabScore: 84,
  toneScore: 83,
  communicationScore: 86,
  totalScore: 83.3,
  modelSuggestedLevel: 'Shuo 3',
  confidenceScore: 0.72,
  finalLaoshiLevel: 'Shuo 3',
  laoshiNotes: 'Siap masuk Shuo 3',
  isValidated: true,
  student: { fullName: 'Nadia Putri', studentCode: 'HX-2026-0001' },
  evaluator: { name: 'Laoshi Mei' },
};

describe('Assessments Private API Endpoints', () => {
  const originalFetch = globalThis.fetch;
  const originalAiUrl = env.AI_SERVICE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    env.AI_SERVICE_URL = 'https://ai.example.test';
    txMock.student.findMany.mockResolvedValue([]);
    txMock.assessment.findMany.mockResolvedValue([{ assessmentId: 'A0822' }]);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    env.AI_SERVICE_URL = originalAiUrl;
  });

  it('should reject unauthenticated requests with 401 and allow pemilik/laoshi write/predict actions', async () => {
    const noAuthGet = await request(app).get('/api/v1/assessments');
    expect(noAuthGet.status).toBe(401);

    const noAuthPredict = await request(app).post('/api/v1/assessments/predict-level').send({
      level_diminta: 3,
      pelafalan: 80,
      kelancaran: 80,
      tata_bahasa: 80,
      kosakata: 80,
      nada: 80,
      komunikasi: 80,
    });
    expect(noAuthPredict.status).toBe(401);

    const laoshiToken = jwt.sign(
      { userId: 'laoshi-uuid-789', email: 'laoshi@haoxing.id', role: 'laoshi' },
      env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    const pemilikBadPredict = await request(app)
      .post('/api/v1/assessments/predict-level')
      .set('Authorization', `Bearer ${pemilikToken}`)
      .send({ level_diminta: 9, pelafalan: 80 });
    expect(pemilikBadPredict.status).toBe(400);

    const laoshiBadCreate = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${laoshiToken}`)
      .send({});
    expect(laoshiBadCreate.status).toBe(400);
  });

  it('POST /api/v1/assessments/predict-level & /predict-hsk should validate input and proxy AI (plus fallback)', async () => {
    const invalidShuo = await request(app)
      .post('/api/v1/assessments/predict-level')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ level_diminta: 9, pelafalan: 80 });
    expect(invalidShuo.status).toBe(400);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        level_saran: 'Shuo 3',
        probabilitas: { 'Shuo 3': 0.547, 'Shuo 4': 0.453 },
        nilai_akhir: 100,
        kategori: 'Excellent',
        catatan: 'Saran saja, keputusan akhir di laoshi',
        model: 'Logistic Regression',
      }),
    }) as unknown as typeof fetch;

    const okShuo = await request(app)
      .post('/api/v1/assessments/predict-level')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        level_diminta: 3,
        pelafalan: 100,
        kelancaran: 100,
        tata_bahasa: 100,
        kosakata: 100,
        nada: 100,
        komunikasi: 100,
      });
    expect(okShuo.status).toBe(200);
    expect(okShuo.body.data.modelSuggestedLevel).toBe('Shuo 3');
    expect(okShuo.body.data.aiStatus).toBe('live');

    env.AI_SERVICE_URL = '';
    const fallbackHsk = await request(app)
      .post('/api/v1/assessments/predict-hsk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        pelafalan: 90,
        kelancaran: 90,
        tata_bahasa: 88,
        kosakata: 89,
        nada: 91,
        komunikasi: 90,
      });
    expect(fallbackHsk.status).toBe(200);
    expect(fallbackHsk.body.data.aiStatus).toBe('fallback');
    expect(fallbackHsk.body.data.modelSuggestedLevel).toBe('HSK 4B');
  });

  it('should support full CRUD lifecycle on /api/v1/assessments for admin and read access for pemilik', async () => {
    vi.mocked(prisma.assessment.count).mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    vi.mocked(prisma.assessment.findMany).mockResolvedValueOnce([sampleRow] as never);

    const listRes = await request(app)
      .get('/api/v1/assessments?isValidated=true')
      .set('Authorization', `Bearer ${pemilikToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.assessments).toHaveLength(1);

    vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(null);
    const missingGet = await request(app)
      .get('/api/v1/assessments/A9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingGet.status).toBe(404);

    txMock.student.findFirst.mockResolvedValueOnce({ studentId: 'HX-26001' });
    txMock.assessment.create.mockResolvedValueOnce(sampleRow);
    const createRes = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: 'HX-26001',
        requestedLevel: 'Shuo 3',
        pronunciationScore: 85,
        fluencyScore: 82,
        grammarScore: 80,
        vocabScore: 84,
        toneScore: 83,
        communicationScore: 86,
        modelSuggestedLevel: 'Shuo 3',
        finalLaoshiLevel: 'Shuo 3',
        skipAi: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.assessment.assessmentId).toBe('A0823');

    vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(sampleRow as never);
    txMock.assessment.update.mockResolvedValueOnce({
      ...sampleRow,
      finalLaoshiLevel: 'Shuo 4',
    });
    const updateRes = await request(app)
      .patch('/api/v1/assessments/A0823')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ finalLaoshiLevel: 'Shuo 4', isValidated: true });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.assessment.finalLaoshiLevel).toBe('Shuo 4');

    vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(sampleRow as never);
    txMock.assessment.update.mockResolvedValueOnce({
      ...sampleRow,
      isValidated: false,
    });
    const unvalidateRes = await request(app)
      .patch('/api/v1/assessments/A0823')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isValidated: false });
    expect(unvalidateRes.status).toBe(200);
    expect(unvalidateRes.body.data.assessment.isValidated).toBe(false);

    vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(sampleRow as never);
    vi.mocked(prisma.assessment.delete).mockResolvedValueOnce(sampleRow as never);
    const deleteRes = await request(app)
      .delete('/api/v1/assessments/A0823')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.assessmentId).toBe('A0823');
  });
});
