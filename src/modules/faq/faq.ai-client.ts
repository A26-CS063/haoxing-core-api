import { env } from '../../config/env.js';
import { FastApiFaqResponse } from '../../types/faq.types.js';
import { fastApiFaqResponseSchema } from './faq.schema.js';

const RETRY_DELAY_MS = 300;
const MAX_RETRY_ATTEMPTS = 1;

export class FaqAiServiceError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly detailMessage?: string,
    public readonly isRetryable = true
  ) {
    super(message);
    this.name = 'FaqAiServiceError';
  }
}

export class FaqAiClient {
  static buildEndpointUrl(): string {
    const baseUrl = (env.AI_SERVICE_URL ?? '').trim().replace(/\/+$/, '');
    if (!baseUrl) {
      throw new FaqAiServiceError(
        503,
        'Layanan Gen AI FAQ belum dikonfigurasi pada server',
        'AI_SERVICE_URL is not configured',
        false
      );
    }

    const rawPath = env.AI_FAQ_PATH.trim() || '/api/v1/faq';
    const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    return `${baseUrl}${normalizedPath}`;
  }

  private static async executeSingleAttempt(
    url: string,
    pertanyaan: string
  ): Promise<FastApiFaqResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), env.AI_SERVICE_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ pertanyaan }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text().catch(() => '');
        const detail = `Upstream HTTP ${response.status}${errorBody ? `: ${errorBody.slice(0, 300)}` : ''}`;

        if (response.status === 422) {
          throw new FaqAiServiceError(
            502,
            'Layanan Gen AI FAQ menolak format permintaan yang dikirim',
            detail,
            false
          );
        }

        throw new FaqAiServiceError(
          502,
          'Layanan Gen AI FAQ gagal memproses pertanyaan saat ini. Silakan coba lagi nanti.',
          detail,
          response.status >= 500
        );
      }

      let rawJson: unknown;
      try {
        rawJson = await response.json();
      } catch (parseErr) {
        throw new FaqAiServiceError(
          502,
          'Format respons dari layanan Gen AI FAQ tidak valid',
          parseErr instanceof Error ? parseErr.message : 'Invalid JSON response',
          false
        );
      }

      const parsed = fastApiFaqResponseSchema.safeParse(rawJson);
      if (!parsed.success) {
        throw new FaqAiServiceError(
          502,
          'Format data dari layanan Gen AI FAQ tidak sesuai kontrak',
          parsed.error.message,
          false
        );
      }

      return parsed.data;
    } catch (error) {
      if (error instanceof FaqAiServiceError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new FaqAiServiceError(
          504,
          'Layanan Gen AI FAQ melebihi batas waktu respons. Silakan coba beberapa saat lagi.',
          `Request timed out after ${env.AI_SERVICE_TIMEOUT_MS}ms`,
          true
        );
      }

      throw new FaqAiServiceError(
        503,
        'Tidak dapat terhubung ke layanan Gen AI FAQ saat ini. Silakan coba beberapa saat lagi.',
        error instanceof Error ? error.message : 'Unknown network error',
        true
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }

  static async ask(pertanyaan: string): Promise<FastApiFaqResponse> {
    const url = FaqAiClient.buildEndpointUrl();
    let lastError: unknown;

    for (let attempt = 0; attempt <= MAX_RETRY_ATTEMPTS; attempt += 1) {
      try {
        return await FaqAiClient.executeSingleAttempt(url, pertanyaan);
      } catch (error) {
        lastError = error;
        const canRetry =
          attempt < MAX_RETRY_ATTEMPTS && error instanceof FaqAiServiceError && error.isRetryable;

        if (!canRetry) {
          throw error;
        }

        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }

    throw lastError;
  }
}
