import { PaginationMeta } from './finance.types.js';

export type AssessmentTypeValue = 'pretest_wawancara' | 'nilai_akhir_kelas';
export type AssessmentTrack = 'shuo' | 'hsk';
export type AiPredictionStatus = 'live' | 'fallback' | 'skipped';

export interface RubricScoresPayload {
  pronunciationScore: number;
  fluencyScore: number;
  grammarScore: number;
  vocabScore: number;
  toneScore: number;
  communicationScore: number;
}

export interface FastApiLevelPredictionResponse {
  level_saran: string;
  probabilitas: Record<string, number>;
  nilai_akhir: number;
  kategori: string;
  catatan: string;
  model: string;
}

export interface AiPredictionResult {
  track: AssessmentTrack;
  modelSuggestedLevel: string;
  confidenceScore: number | null;
  totalScore: number;
  probabilitas: Record<string, number>;
  kategori: string;
  catatan: string;
  model: string;
  aiStatus: AiPredictionStatus;
  aiMessage: string;
}

export interface AssessmentResponse {
  assessmentId: string;
  studentId: string;
  studentName: string | null;
  studentCode: string | null;
  registrationId: string | null;
  assessmentType: AssessmentTypeValue;
  requestedLevel: string;
  evaluatorId: string | null;
  evaluatorName: string | null;
  assessmentDate: string;
  pronunciationScore: number;
  fluencyScore: number;
  grammarScore: number;
  vocabScore: number;
  toneScore: number;
  communicationScore: number;
  totalScore: number;
  modelSuggestedLevel: string | null;
  confidenceScore: number | null;
  finalLaoshiLevel: string | null;
  laoshiNotes: string | null;
  isValidated: boolean;
}

export interface SaveAssessmentResult {
  assessment: AssessmentResponse;
  aiEvaluation: AiPredictionResult;
}

export interface AssessmentListResponse {
  assessments: AssessmentResponse[];
  summary: {
    total: number;
    validatedCount: number;
    pendingValidationCount: number;
  };
  pagination: PaginationMeta;
}
