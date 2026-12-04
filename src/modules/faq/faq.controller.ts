import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import { askFaqSchema, faqHistoryQuerySchema, faqIdParamSchema } from './faq.schema.js';
import { FaqAskFailedError, FaqService } from './faq.service.js';

export class FaqController {
  static async ask(req: AuthenticatedRequest, res: Response): Promise<void> {
    const bodyParse = askFaqSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Pertanyaan FAQ tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const result = await FaqService.askFaq(bodyParse.data, {
        clientIp: req.ip ?? null,
        requestedById: req.user?.userId ?? null,
      });

      res.status(200).json({
        success: true,
        message: 'Jawaban FAQ berhasil dihasilkan oleh asisten AI',
        data: result,
      });
    } catch (error) {
      if (error instanceof FaqAskFailedError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
          ...(error.faqId ? { data: { faqId: error.faqId, status: 'failed' } } : {}),
        });
        return;
      }
      throw error;
    }
  }

  static async getHistories(req: Request, res: Response): Promise<void> {
    const queryParse = faqHistoryQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter riwayat FAQ tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await FaqService.getFaqHistories(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Riwayat layanan Gen AI FAQ berhasil diambil',
      data: result,
    });
  }

  static async getHistoryById(req: Request, res: Response): Promise<void> {
    const paramParse = faqIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID riwayat FAQ tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const record = await FaqService.getFaqHistoryById(paramParse.data.id);
    if (!record) {
      res.status(404).json({
        success: false,
        message: 'Data riwayat FAQ tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail riwayat FAQ berhasil diambil',
      data: record,
    });
  }

  static async deleteHistory(req: Request, res: Response): Promise<void> {
    const paramParse = faqIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID riwayat FAQ tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deleted = await FaqService.deleteFaqHistory(paramParse.data.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Data riwayat FAQ tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data riwayat FAQ berhasil dihapus',
      data: deleted,
    });
  }
}
