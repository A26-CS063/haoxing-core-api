import { PaginationMeta } from './finance.types.js';

export type FaqQueryStatusType = 'success' | 'failed';

export interface FastApiFaqResponse {
  jawaban: string;
  sumber: string[];
  mode: string;
}

export interface FaqAskResult {
  faqId: string;
  pertanyaan: string;
  jawaban: string;
  sumber: string[];
  mode: string;
  status: FaqQueryStatusType;
  responseTimeMs: number;
  createdAt: string;
}

export interface FaqHistoryRecord {
  faqId: string;
  pertanyaan: string;
  jawaban: string | null;
  sumber: string[];
  mode: string | null;
  status: FaqQueryStatusType;
  errorMessage: string | null;
  responseTimeMs: number | null;
  clientIp: string | null;
  requestedById: string | null;
  requestedByEmail: string | null;
  createdAt: string;
}

export interface FaqHistorySummary {
  total: number;
  successCount: number;
  failedCount: number;
  averageResponseTimeMs: number;
}

export interface FaqHistoryListResponse {
  histories: FaqHistoryRecord[];
  summary: FaqHistorySummary;
  pagination: PaginationMeta;
}
