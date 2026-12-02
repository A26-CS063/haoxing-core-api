import { PaginationMeta } from './finance.types.js';

export type ReviewSentimentType = 'positif' | 'negatif';

export interface ReviewResponse {
  reviewId: string;
  studentId: string;
  studentName: string | null;
  reviewDate: string;
  rating: number;
  reviewText: string;
  sentimentLabel: ReviewSentimentType | null;
  labelSource: string | null;
}

export interface ReviewSummaryStats {
  totalReviews: number;
  averageRating: number;
  positifCount: number;
  negatifCount: number;
  unlabeledCount: number;
}

export interface ReviewListResponse {
  reviews: ReviewResponse[];
  summary: ReviewSummaryStats;
  pagination: PaginationMeta;
}
