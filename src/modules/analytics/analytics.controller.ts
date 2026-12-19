import { NextFunction, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import { AnalyticsQueryInput, analyticsQuerySchema } from './analytics.schema.js';
import { AnalyticsService } from './analytics.service.js';

function parseAnalyticsQuery(req: AuthenticatedRequest, res: Response): AnalyticsQueryInput | null {
  const parsed = analyticsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Parameter query analytics tidak valid',
      errors: parsed.error.flatten().fieldErrors,
    });
    return null;
  }
  return parsed.data;
}

export class AnalyticsController {
  static async getOverview(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = parseAnalyticsQuery(req, res);
      if (!query) return;

      const role = req.user?.role ?? 'laoshi';
      const data = await AnalyticsService.getOverview(query, role);

      res.status(200).json({
        success: true,
        message: 'Data analytics overview berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getStudents(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = parseAnalyticsQuery(req, res);
      if (!query) return;

      const data = await AnalyticsService.getStudentsAnalytics(query);
      res.status(200).json({
        success: true,
        message: 'Data analytics siswa berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getClasses(
    _req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const data = await AnalyticsService.getClassesAnalytics();
      res.status(200).json({
        success: true,
        message: 'Data analytics kelas berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAssessments(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = parseAnalyticsQuery(req, res);
      if (!query) return;

      const data = await AnalyticsService.getAssessmentsAnalytics(query);
      res.status(200).json({
        success: true,
        message: 'Data analytics penilaian berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getReviews(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = parseAnalyticsQuery(req, res);
      if (!query) return;

      const data = await AnalyticsService.getReviewsAnalytics(query);
      res.status(200).json({
        success: true,
        message: 'Data analytics ulasan berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getFinance(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const query = parseAnalyticsQuery(req, res);
      if (!query) return;

      const data = await AnalyticsService.getFinanceAnalytics(query);
      res.status(200).json({
        success: true,
        message: 'Data analytics keuangan berhasil diambil',
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}
