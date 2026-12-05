import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import { AssessmentAiClient } from './assessments.ai-client.js';
import {
  assessmentIdParamSchema,
  assessmentQuerySchema,
  createAssessmentSchema,
  predictHskSchema,
  predictLevelSchema,
  updateAssessmentSchema,
} from './assessments.schema.js';
import { AssessmentServiceError, AssessmentsService } from './assessments.service.js';

function handleAssessmentError(error: unknown, res: Response): void {
  if (error instanceof AssessmentServiceError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }
  throw error;
}

export class AssessmentsController {
  static async predictLevel(req: Request, res: Response): Promise<void> {
    const bodyParse = predictLevelSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter prediksi level Shuo tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const { requestedLevel, ...scores } = bodyParse.data;
    const prediction = await AssessmentAiClient.predictShuo(requestedLevel, scores);

    res.status(200).json({
      success: true,
      message:
        prediction.aiStatus === 'live'
          ? 'Prediksi level Shuo berhasil dihasilkan oleh layanan AI'
          : 'Layanan AI sedang tidak tersedia; menampilkan estimasi fallback lokal Shuo',
      data: prediction,
    });
  }

  static async predictHsk(req: Request, res: Response): Promise<void> {
    const bodyParse = predictHskSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter prediksi level HSK tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const prediction = await AssessmentAiClient.predictHsk(bodyParse.data);

    res.status(200).json({
      success: true,
      message:
        prediction.aiStatus === 'live'
          ? 'Prediksi level HSK berhasil dihasilkan oleh layanan AI'
          : 'Layanan AI sedang tidak tersedia; menampilkan estimasi fallback lokal HSK',
      data: prediction,
    });
  }

  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = assessmentQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter penilaian tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await AssessmentsService.getAllAssessments(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar penilaian siswa berhasil diambil',
      data: result,
    });
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const paramParse = assessmentIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID penilaian tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const assessment = await AssessmentsService.getAssessmentById(paramParse.data.id);
    if (!assessment) {
      res.status(404).json({
        success: false,
        message: 'Data penilaian siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail penilaian siswa berhasil diambil',
      data: assessment,
    });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    const bodyParse = createAssessmentSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data input penilaian siswa tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const adminUserId = req.user?.userId;
    if (!adminUserId) {
      res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid',
      });
      return;
    }

    try {
      const result = await AssessmentsService.createAssessment(bodyParse.data, adminUserId);
      res.status(201).json({
        success: true,
        message: 'Data penilaian siswa berhasil disimpan',
        data: result,
      });
    } catch (error) {
      handleAssessmentError(error, res);
    }
  }

  static async update(req: Request, res: Response): Promise<void> {
    const paramParse = assessmentIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID penilaian tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateAssessmentSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pembaruan penilaian tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const updated = await AssessmentsService.updateAssessment(paramParse.data.id, bodyParse.data);
      if (!updated) {
        res.status(404).json({
          success: false,
          message: 'Data penilaian siswa tidak ditemukan',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Data penilaian siswa berhasil diperbarui',
        data: updated,
      });
    } catch (error) {
      handleAssessmentError(error, res);
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    const paramParse = assessmentIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID penilaian tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deleted = await AssessmentsService.deleteAssessment(paramParse.data.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Data penilaian siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data penilaian siswa berhasil dihapus',
      data: deleted,
    });
  }
}
