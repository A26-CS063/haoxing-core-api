import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  },
}));

import { prisma } from '../../../config/database.js';
import { AssessmentAiClient, calculateAverageRubricScore } from '../assessments.ai-client.js';
import { AssessmentServiceError, AssessmentsService } from '../assessments.service.js';

const sampleScores = {
  pronunciationScore: 90,
  fluencyScore: 84,
  grammarScore: 80,
  vocabScore: 82,
  toneScore: 86,
  communicationScore: 88,
};

function makeAssessmentRow(overrides: Record<string, unknown> = {}) {
  return {
    assessmentId: 'A0823',
    studentId: 'HX-26001',
    registrationId: null,
    assessmentType: 'pretest_wawancara',
    requestedLevel: 'Shuo 3',
    evaluatorId: 'L01',
    assessmentDate: new Date('2026-12-05T00:00:00.000Z'),
    pronunciationScore: 90,
    fluencyScore: 84,
    grammarScore: 80,
    vocabScore: 82,
    toneScore: 86,
    communicationScore: 88,
    totalScore: 85,
    modelSuggestedLevel: 'Shuo 3',
    confidenceScore: 0.78,
    finalLaoshiLevel: 'Shuo 3',
    laoshiNotes: 'Catatan awal',
    isValidated: true,
    student: { fullName: 'Nadia Putri', studentCode: 'HX-2026-0001' },
    evaluator: { name: 'Laoshi Mei' },
    ...overrides,
  };
}

describe('AssessmentAiClient & AssessmentsService', () => {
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

  describe('AssessmentAiClient', () => {
    it('calculateAverageRubricScore should round average to 1 decimal place', () => {
      expect(calculateAverageRubricScore(sampleScores)).toBe(85);
    });

    it('predictShuo should send level_diminta integer + 6 scores and map FastAPI response', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          level_saran: 'Shuo 4',
          probabilitas: { 'Shuo 3': 0.25, 'Shuo 4': 0.75 },
          nilai_akhir: 85,
          kategori: 'Excellent',
          catatan: 'Saran saja, keputusan akhir di laoshi',
          model: 'Logistic Regression',
        }),
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const result = await AssessmentAiClient.predictShuo('Shuo 3', sampleScores);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe('https://ai.example.test/api/v1/predict-level');
      expect(JSON.parse(String(init.body))).toEqual({
        level_diminta: 3,
        pelafalan: 90,
        kelancaran: 84,
        tata_bahasa: 80,
        kosakata: 82,
        nada: 86,
        komunikasi: 88,
      });
      expect(result.aiStatus).toBe('live');
      expect(result.modelSuggestedLevel).toBe('Shuo 4');
      expect(result.confidenceScore).toBe(0.75);
      expect(result.totalScore).toBe(85);
    });

    it('predictHsk should call /api/v1/predict-hsk without level_diminta', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          level_saran: 'HSK 4A',
          probabilitas: { 'HSK 3': 0.1, 'HSK 4A': 0.88, 'HSK 4B': 0.02 },
          nilai_akhir: 85,
          kategori: 'Excellent',
          catatan: 'Saran saja',
          model: 'Logistic Regression',
        }),
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const result = await AssessmentAiClient.predictHsk(sampleScores);
      const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe('https://ai.example.test/api/v1/predict-hsk');
      expect(JSON.parse(String(init.body))).not.toHaveProperty('level_diminta');
      expect(result.track).toBe('hsk');
      expect(result.modelSuggestedLevel).toBe('HSK 4A');
      expect(result.confidenceScore).toBe(0.88);
    });

    it('should retry once on HTTP 500 or AbortError timeout and succeed on second attempt', async () => {
      const abortErr = new Error('timeout');
      abortErr.name = 'AbortError';

      const fetchMock = vi
        .fn()
        .mockRejectedValueOnce(abortErr)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            level_saran: 'Shuo 3',
            probabilitas: { 'Shuo 3': 0.62 },
            nilai_akhir: 85,
            kategori: 'Excellent',
            catatan: 'Ok',
            model: 'Logistic Regression',
          }),
        });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const result = await AssessmentAiClient.predictShuo(3, sampleScores);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.aiStatus).toBe('live');
      expect(result.modelSuggestedLevel).toBe('Shuo 3');
    });

    it('should NOT retry on HTTP 422 and should return local fallback estimation', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        text: async () => '{"detail":"Validation Error"}',
      });
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const result = await AssessmentAiClient.predictHsk(sampleScores);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(result.aiStatus).toBe('fallback');
      expect(result.modelSuggestedLevel).toBe('HSK 4A');
      expect(result.model).toBe('Rule-Based Fallback');
      expect(result.aiMessage).toContain('HTTP 422');
    });

    it('should return rule-based fallback immediately when AI_SERVICE_URL is empty', async () => {
      env.AI_SERVICE_URL = '';
      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const result = await AssessmentAiClient.predictShuo(2, {
        pronunciationScore: 92,
        fluencyScore: 90,
        grammarScore: 88,
        vocabScore: 89,
        toneScore: 91,
        communicationScore: 90,
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.aiStatus).toBe('fallback');
      expect(result.modelSuggestedLevel).toBe('Shuo 5');
      expect(result.kategori).toBe('Excellent');
    });
  });

  describe('AssessmentsService', () => {
    it('getAllAssessments should build filters and compute validation summary', async () => {
      vi.mocked(prisma.assessment.count).mockResolvedValueOnce(10).mockResolvedValueOnce(7);
      vi.mocked(prisma.assessment.findMany).mockResolvedValueOnce([makeAssessmentRow()] as never);

      const res = await AssessmentsService.getAllAssessments({
        search: 'Nadia',
        studentId: 'HX-26001',
        assessmentType: 'pretest_wawancara',
        isValidated: 'true',
        page: 1,
        limit: 50,
      });

      expect(res.summary).toEqual({
        total: 10,
        validatedCount: 7,
        pendingValidationCount: 3,
      });
      expect(res.assessments[0].assessmentId).toBe('A0823');
      expect(res.assessments[0].assessmentDate).toBe('2026-12-05');
    });

    it('createAssessment should onboard newStudent, generate A0823 ID, and run AI when modelSuggestedLevel not passed', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          level_saran: 'Shuo 4',
          probabilitas: { 'Shuo 4': 0.81 },
          nilai_akhir: 85,
          kategori: 'Excellent',
          catatan: 'Saran saja',
          model: 'Logistic Regression',
        }),
      }) as unknown as typeof fetch;

      txMock.student.create.mockResolvedValueOnce({ studentId: 'HX-26001' });
      txMock.teacher.findUnique.mockResolvedValueOnce({ teacherId: 'L01' });
      txMock.assessment.create.mockResolvedValueOnce(
        makeAssessmentRow({ modelSuggestedLevel: 'Shuo 4', finalLaoshiLevel: 'Shuo 3' })
      );

      const result = await AssessmentsService.createAssessment(
        {
          newStudent: {
            fullName: 'Budi Santoso',
            phone: '08123456789',
            city: 'Jakarta',
            age: 22,
          },
          assessmentType: 'pretest_wawancara',
          requestedLevel: 3,
          evaluatorId: 'L01',
          ...sampleScores,
          finalLaoshiLevel: 'Shuo 3',
          skipAi: false,
        },
        'admin-uuid-1'
      );

      expect(txMock.student.create).toHaveBeenCalledTimes(1);
      expect(txMock.assessment.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            assessmentId: 'A0823',
            studentId: 'HX-26001',
            requestedLevel: 'Shuo 3',
            modelSuggestedLevel: 'Shuo 4',
            finalLaoshiLevel: 'Shuo 3',
            isValidated: true,
          }),
        })
      );
      expect(result.aiEvaluation.aiStatus).toBe('live');
    });

    it('createAssessment should throw 404 when student or teacher is missing and 400 when registration belongs to another student', async () => {
      txMock.student.findFirst.mockResolvedValueOnce(null);
      await expect(
        AssessmentsService.createAssessment(
          {
            studentId: 'HX-99999',
            assessmentType: 'pretest_wawancara',
            requestedLevel: 'Shuo 2',
            ...sampleScores,
            skipAi: true,
          },
          'admin-1'
        )
      ).rejects.toThrow(new AssessmentServiceError(404, 'Data siswa tidak ditemukan'));

      txMock.student.findFirst.mockResolvedValueOnce({ studentId: 'HX-26001' });
      txMock.registration.findUnique.mockResolvedValueOnce({
        registrationId: 'REG-2026-0001',
        studentId: 'HX-26002',
      });
      await expect(
        AssessmentsService.createAssessment(
          {
            studentId: 'HX-26001',
            registrationId: 'REG-2026-0001',
            assessmentType: 'pretest_wawancara',
            requestedLevel: 'Shuo 2',
            ...sampleScores,
            skipAi: true,
          },
          'admin-1'
        )
      ).rejects.toThrow(
        new AssessmentServiceError(400, 'ID registrasi bukan milik siswa tersebut')
      );
    });

    it('createAssessment & updateAssessment should sync Student.hasPretest and Registration.pretestStatus when validated', async () => {
      txMock.student.findFirst.mockResolvedValueOnce({ studentId: 'HX-26001' });
      txMock.registration.findUnique.mockResolvedValueOnce({
        registrationId: 'REG-2026-0001',
        studentId: 'HX-26001',
      });
      txMock.assessment.create.mockResolvedValueOnce(
        makeAssessmentRow({ registrationId: 'REG-2026-0001', finalLaoshiLevel: 'HSK 3' })
      );

      await AssessmentsService.createAssessment(
        {
          studentId: 'HX-26001',
          registrationId: 'REG-2026-0001',
          assessmentType: 'pretest_wawancara',
          track: 'hsk',
          requestedLevel: 'HSK 3',
          ...sampleScores,
          modelSuggestedLevel: 'HSK 4A',
          finalLaoshiLevel: 'HSK 3',
          isValidated: true,
          skipAi: true,
        },
        'admin-1'
      );

      expect(txMock.student.update).toHaveBeenCalledWith({
        where: { studentId: 'HX-26001' },
        data: { hasPretest: true, recommendedHsk: 'HSK 3' },
      });
      expect(txMock.registration.update).toHaveBeenCalledWith({
        where: { registrationId: 'REG-2026-0001' },
        data: { pretestStatus: 'sudah' },
      });

      vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(
        makeAssessmentRow({
          registrationId: 'REG-2026-0001',
          isValidated: false,
          finalLaoshiLevel: null,
        }) as never
      );
      txMock.assessment.update.mockResolvedValueOnce(
        makeAssessmentRow({
          registrationId: 'REG-2026-0001',
          finalLaoshiLevel: 'Shuo 4',
          isValidated: true,
        })
      );

      const updated = await AssessmentsService.updateAssessment('A0823', {
        finalLaoshiLevel: 'Shuo 4',
        reEvaluateAi: false,
      });

      expect(updated?.assessment.finalLaoshiLevel).toBe('Shuo 4');
      expect(txMock.student.update).toHaveBeenCalledTimes(2);
      expect(txMock.registration.update).toHaveBeenCalledTimes(2);
    });

    it('getAssessmentById & deleteAssessment should return null when missing and return mapped item when found', async () => {
      vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(null);
      expect(await AssessmentsService.getAssessmentById('A9999')).toBeNull();

      vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(makeAssessmentRow() as never);
      const found = await AssessmentsService.getAssessmentById('A0823');
      expect(found?.studentName).toBe('Nadia Putri');

      vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(null);
      expect(await AssessmentsService.deleteAssessment('A9999')).toBeNull();

      vi.mocked(prisma.assessment.findUnique).mockResolvedValueOnce(makeAssessmentRow() as never);
      vi.mocked(prisma.assessment.delete).mockResolvedValueOnce(makeAssessmentRow() as never);
      const deleted = await AssessmentsService.deleteAssessment('A0823');
      expect(deleted?.assessmentId).toBe('A0823');
    });
  });
});
