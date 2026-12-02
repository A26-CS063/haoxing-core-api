import { Request, Response } from 'express';
import { FinanceServiceError } from '../finance/finance.service.js';
import {
  createReviewSchema,
  reviewIdParamSchema,
  reviewQuerySchema,
  updateReviewSchema,
} from './reviews.schema.js';
import { ReviewsService } from './reviews.service.js';

export class ReviewsController {
  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = reviewQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter ulasan siswa tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ReviewsService.getAllReviews(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar ulasan siswa berhasil diambil',
      data: result,
    });
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const paramParse = reviewIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const review = await ReviewsService.getReviewById(paramParse.data.id);
    if (!review) {
      res.status(404).json({
        success: false,
        message: 'Data ulasan siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail ulasan siswa berhasil diambil',
      data: review,
    });
  }

  static async create(req: Request, res: Response): Promise<void> {
    const bodyParse = createReviewSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data ulasan siswa tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const created = await ReviewsService.createReview(bodyParse.data);
      res.status(201).json({
        success: true,
        message: 'Ulasan siswa berhasil ditambahkan',
        data: created,
      });
    } catch (error) {
      if (error instanceof FinanceServiceError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }
      throw error;
    }
  }

  static async update(req: Request, res: Response): Promise<void> {
    const paramParse = reviewIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateReviewSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Data pembaruan ulasan tidak valid',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const updated = await ReviewsService.updateReview(paramParse.data.id, bodyParse.data);
    if (!updated) {
      res.status(404).json({
        success: false,
        message: 'Data ulasan siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data ulasan siswa berhasil diperbarui',
      data: updated,
    });
  }

  static async delete(req: Request, res: Response): Promise<void> {
    const paramParse = reviewIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deleted = await ReviewsService.deleteReview(paramParse.data.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Data ulasan siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data ulasan siswa berhasil dihapus',
      data: deleted,
    });
  }
}
