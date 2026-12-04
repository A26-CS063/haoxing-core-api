import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../config/database.js';
import {
  FaqAskResult,
  FaqHistoryListResponse,
  FaqHistoryRecord,
  FaqQueryStatusType,
} from '../../types/faq.types.js';
import { FaqAiClient, FaqAiServiceError } from './faq.ai-client.js';
import { AskFaqInput, FaqHistoryQueryInput } from './faq.schema.js';

export class FaqAskFailedError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly faqId: string | null
  ) {
    super(message);
    this.name = 'FaqAskFailedError';
  }
}

interface FaqHistoryRow {
  faqId: string;
  question: string;
  answer: string | null;
  sources: Prisma.JsonValue;
  mode: string | null;
  status: string;
  errorMessage: string | null;
  responseTimeMs: number | null;
  clientIp: string | null;
  requestedById: string | null;
  createdAt: Date;
  requestedBy?: { email: string } | null;
}

function parseSources(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function mapFaqHistory(row: FaqHistoryRow): FaqHistoryRecord {
  return {
    faqId: row.faqId,
    pertanyaan: row.question,
    jawaban: row.answer,
    sumber: parseSources(row.sources),
    mode: row.mode,
    status: row.status as FaqQueryStatusType,
    errorMessage: row.errorMessage,
    responseTimeMs: row.responseTimeMs,
    clientIp: row.clientIp,
    requestedById: row.requestedById,
    requestedByEmail: row.requestedBy?.email ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class FaqService {
  static async askFaq(
    input: AskFaqInput,
    context: { clientIp?: string | null; requestedById?: string | null } = {}
  ): Promise<FaqAskResult> {
    const startedAt = Date.now();

    try {
      const aiResult = await FaqAiClient.ask(input.pertanyaan);
      const responseTimeMs = Math.max(1, Date.now() - startedAt);

      const saved = await prisma.faqHistory.create({
        data: {
          question: input.pertanyaan,
          answer: aiResult.jawaban,
          sources: aiResult.sumber,
          mode: aiResult.mode,
          status: 'success',
          responseTimeMs,
          clientIp: context.clientIp ?? null,
          requestedById: context.requestedById ?? null,
        },
      });

      return {
        faqId: saved.faqId,
        pertanyaan: saved.question,
        jawaban: aiResult.jawaban,
        sumber: aiResult.sumber,
        mode: aiResult.mode,
        status: 'success',
        responseTimeMs,
        createdAt: saved.createdAt.toISOString(),
      };
    } catch (error) {
      const responseTimeMs = Math.max(1, Date.now() - startedAt);

      if (error instanceof FaqAiServiceError) {
        let recordedFaqId: string | null = null;
        try {
          const failedLog = await prisma.faqHistory.create({
            data: {
              question: input.pertanyaan,
              status: 'failed',
              errorMessage: error.detailMessage ?? error.message,
              responseTimeMs,
              clientIp: context.clientIp ?? null,
              requestedById: context.requestedById ?? null,
            },
          });
          recordedFaqId = failedLog.faqId;
        } catch (dbErr) {
          console.error('[ERROR] Failed to persist Gen AI FAQ failure log:', dbErr);
        }

        throw new FaqAskFailedError(error.statusCode, error.message, recordedFaqId);
      }

      console.error('[ERROR] Unexpected failure in FaqService.askFaq:', error);
      throw new FaqAskFailedError(
        500,
        'Terjadi kesalahan saat menyimpan atau memproses permintaan FAQ',
        null
      );
    }
  }

  static async getFaqHistories(query: FaqHistoryQueryInput): Promise<FaqHistoryListResponse> {
    const where: Prisma.FaqHistoryWhereInput = {};

    if (query.search) {
      where.OR = [
        { question: { contains: query.search, mode: 'insensitive' } },
        { answer: { contains: query.search, mode: 'insensitive' } },
        { errorMessage: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.mode) {
      where.mode = query.mode;
    }

    if (query.startDate || query.endDate) {
      where.createdAt = {
        ...(query.startDate ? { gte: new Date(`${query.startDate}T00:00:00.000Z`) } : {}),
        ...(query.endDate ? { lte: new Date(`${query.endDate}T23:59:59.999Z`) } : {}),
      };
    }

    const skip = (query.page - 1) * query.limit;

    const [total, successCount, latencyAgg, rows] = await Promise.all([
      prisma.faqHistory.count({ where }),
      prisma.faqHistory.count({ where: { ...where, status: 'success' } }),
      prisma.faqHistory.aggregate({
        where,
        _avg: { responseTimeMs: true },
      }),
      prisma.faqHistory.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          requestedBy: { select: { email: true } },
        },
      }),
    ]);

    const avgLatency = latencyAgg._avg.responseTimeMs ?? 0;

    return {
      histories: rows.map((row) => mapFaqHistory(row)),
      summary: {
        total,
        successCount,
        failedCount: total - successCount,
        averageResponseTimeMs: Math.round(avgLatency),
      },
      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  static async getFaqHistoryById(faqId: string): Promise<FaqHistoryRecord | null> {
    const row = await prisma.faqHistory.findUnique({
      where: { faqId },
      include: {
        requestedBy: { select: { email: true } },
      },
    });
    return row ? mapFaqHistory(row) : null;
  }

  static async deleteFaqHistory(faqId: string): Promise<FaqHistoryRecord | null> {
    const existing = await prisma.faqHistory.findUnique({
      where: { faqId },
      include: {
        requestedBy: { select: { email: true } },
      },
    });

    if (!existing) {
      return null;
    }

    await prisma.faqHistory.delete({ where: { faqId } });
    return mapFaqHistory(existing);
  }
}
