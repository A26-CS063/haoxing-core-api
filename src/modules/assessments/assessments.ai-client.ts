import { env } from '../../config/env.js';
import {
  AiPredictionResult,
  AssessmentTrack,
  FastApiLevelPredictionResponse,
  RubricScoresPayload,
} from '../../types/assessment.types.js';
import { fastApiPredictLevelResponseSchema, parseShuoLevelNumber } from './assessments.schema.js';

const RETRY_DELAY_MS = 300;
const MAX_RETRY_ATTEMPTS = 1;

class PredictionUpstreamError extends Error {
  constructor(
    public readonly detailMessage: string,
    public readonly isRetryable: boolean
  ) {
    super(detailMessage);
    this.name = 'PredictionUpstreamError';
  }
}

export function calculateAverageRubricScore(scores: RubricScoresPayload): number {
  const sum =
    scores.pronunciationScore +
    scores.fluencyScore +
    scores.grammarScore +
    scores.vocabScore +
    scores.toneScore +
    scores.communicationScore;
  return Math.round((sum / 6) * 10) / 10;
}

function resolveScoreCategory(score: number): string {
  if (score >= 85) return 'Excellent';
  if (score >= 70) return 'Good';
  if (score >= 55) return 'Fair';
  return 'Needs Improvement';
}

function buildFallbackResult(
  track: AssessmentTrack,
  scores: RubricScoresPayload,
  reasonMessage: string
): AiPredictionResult {
  const avgScore = calculateAverageRubricScore(scores);
  let levelSaran: string;

  if (track === 'shuo') {
    if (avgScore >= 85) levelSaran = 'Shuo 5';
    else if (avgScore >= 75) levelSaran = 'Shuo 4';
    else if (avgScore >= 60) levelSaran = 'Shuo 3';
    else if (avgScore >= 45) levelSaran = 'Shuo 2';
    else levelSaran = 'Shuo 1';
  } else {
    if (avgScore >= 88) levelSaran = 'HSK 4B';
    else if (avgScore >= 75) levelSaran = 'HSK 4A';
    else if (avgScore >= 60) levelSaran = 'HSK 3';
    else if (avgScore >= 45) levelSaran = 'HSK 2';
    else levelSaran = 'HSK 1';
  }

  return {
    track,
    modelSuggestedLevel: levelSaran,
    confidenceScore: null,
    totalScore: avgScore,
    probabilitas: {},
    kategori: resolveScoreCategory(avgScore),
    catatan: 'Estimasi fallback lokal; keputusan akhir tetap di laoshi.',
    model: 'Rule-Based Fallback',
    aiStatus: 'fallback',
    aiMessage: reasonMessage,
  };
}

function buildEndpointUrl(pathValue: string): string | null {
  const baseUrl = (env.AI_SERVICE_URL ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    return null;
  }
  const normalizedPath = pathValue.startsWith('/') ? pathValue : `/${pathValue}`;
  return `${baseUrl}${normalizedPath}`;
}

function toFastApiScoreFields(scores: RubricScoresPayload): Record<string, number> {
  return {
    pelafalan: scores.pronunciationScore,
    kelancaran: scores.fluencyScore,
    tata_bahasa: scores.grammarScore,
    kosakata: scores.vocabScore,
    nada: scores.toneScore,
    komunikasi: scores.communicationScore,
  };
}

async function postPredictionOnce(
  url: string,
  payload: Record<string, number>
): Promise<FastApiLevelPredictionResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.AI_SERVICE_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      const detail = `Layanan AI mengembalikan HTTP ${response.status}${errorText ? `: ${errorText.slice(0, 200)}` : ''}`;
      throw new PredictionUpstreamError(detail, response.status >= 500);
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      throw new PredictionUpstreamError('Format JSON respons layanan AI tidak valid', false);
    }

    const parsed = fastApiPredictLevelResponseSchema.safeParse(rawJson);
    if (!parsed.success) {
      throw new PredictionUpstreamError(
        'Struktur respons layanan AI tidak sesuai kontrak yang diharapkan',
        false
      );
    }

    return parsed.data;
  } catch (error) {
    if (error instanceof PredictionUpstreamError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new PredictionUpstreamError(
        `Layanan AI melebihi batas waktu (${env.AI_SERVICE_TIMEOUT_MS}ms)`,
        true
      );
    }

    throw new PredictionUpstreamError(
      `Tidak dapat terhubung ke layanan AI (${error instanceof Error ? error.message : 'Network error'})`,
      true
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callWithRetryAndFallback(
  track: AssessmentTrack,
  pathValue: string,
  payload: Record<string, number>,
  scores: RubricScoresPayload
): Promise<AiPredictionResult> {
  const url = buildEndpointUrl(pathValue);
  if (!url) {
    return buildFallbackResult(
      track,
      scores,
      'AI_SERVICE_URL belum dikonfigurasi; menggunakan estimasi fallback lokal untuk diperiksa Laoshi.'
    );
  }

  let lastError: PredictionUpstreamError | null = null;

  for (let attempt = 0; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
    try {
      const aiResponse = await postPredictionOnce(url, payload);
      const suggestedProbability =
        typeof aiResponse.probabilitas[aiResponse.level_saran] === 'number'
          ? aiResponse.probabilitas[aiResponse.level_saran]
          : null;

      return {
        track,
        modelSuggestedLevel: aiResponse.level_saran,
        confidenceScore: suggestedProbability,
        totalScore: aiResponse.nilai_akhir,
        probabilitas: aiResponse.probabilitas,
        kategori: aiResponse.kategori,
        catatan: aiResponse.catatan,
        model: aiResponse.model,
        aiStatus: 'live',
        aiMessage: 'Evaluasi AI berhasil dihasilkan oleh layanan Data Science.',
      };
    } catch (error) {
      lastError =
        error instanceof PredictionUpstreamError
          ? error
          : new PredictionUpstreamError('Terjadi kegagalan tak terduga pada layanan AI', false);

      const canRetry = attempt < MAX_RETRY_ATTEMPTS && lastError.isRetryable;
      if (!canRetry) {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }

  const reason = lastError?.detailMessage ?? 'Layanan AI sedang tidak tersedia';
  return buildFallbackResult(
    track,
    scores,
    `${reason}. Menggunakan estimasi fallback lokal agar Admin/Laoshi tetap dapat menyimpan penilaian.`
  );
}

export class AssessmentAiClient {
  static async predictShuo(
    requestedLevel: string | number,
    scores: RubricScoresPayload
  ): Promise<AiPredictionResult> {
    const levelDiminta = parseShuoLevelNumber(requestedLevel);
    if (levelDiminta === null) {
      return buildFallbackResult(
        'shuo',
        scores,
        'Level diminta bukan rentang Shuo 1-5; menggunakan estimasi fallback lokal.'
      );
    }

    return callWithRetryAndFallback(
      'shuo',
      env.AI_PREDICT_LEVEL_PATH,
      {
        level_diminta: levelDiminta,
        ...toFastApiScoreFields(scores),
      },
      scores
    );
  }

  static async predictHsk(scores: RubricScoresPayload): Promise<AiPredictionResult> {
    return callWithRetryAndFallback(
      'hsk',
      env.AI_PREDICT_HSK_PATH,
      toFastApiScoreFields(scores),
      scores
    );
  }
}
