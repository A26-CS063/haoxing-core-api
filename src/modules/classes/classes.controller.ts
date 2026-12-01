import { Request, Response } from 'express';
import {
  classIdParamSchema,
  classQuerySchema,
  createClassSchema,
  updateClassSchema,
} from './classes.schema.js';
import { ClassService } from './classes.service.js';

export class ClassController {
  static async getPublicClasses(req: Request, res: Response): Promise<void> {
    const queryParse = classQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter jadwal kelas tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ClassService.getAllClasses(queryParse.data, true);
    res.status(200).json({
      success: true,
      message: 'Jadwal kelas aktif berhasil diambil',
      data: result,
    });
  }

  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = classQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter jadwal kelas tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ClassService.getAllClasses(queryParse.data, false);
    res.status(200).json({
      success: true,
      message: 'Daftar jadwal kelas berhasil diambil',
      data: result,
    });
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const paramParse = classIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID kelas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const classDetail = await ClassService.getClassById(paramParse.data.id);
    if (!classDetail) {
      res.status(404).json({
        success: false,
        message: 'Jadwal kelas tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail jadwal kelas berhasil diambil',
      data: classDetail,
    });
  }

  static async create(req: Request, res: Response): Promise<void> {
    const bodyParse = createClassSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi data jadwal kelas gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ClassService.createClass(bodyParse.data);
    if (!result.created) {
      const statusCode = result.errorType === 'conflict' ? 409 : 404;
      res.status(statusCode).json({
        success: false,
        message: result.message ?? 'Gagal membuat jadwal kelas',
        ...(result.conflicts ? { data: { conflicts: result.conflicts } } : {}),
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Jadwal kelas berhasil ditambahkan',
      data: result.data,
    });
  }

  static async update(req: Request, res: Response): Promise<void> {
    const paramParse = classIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID kelas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateClassSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pembaruan jadwal kelas gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ClassService.updateClass(paramParse.data.id, bodyParse.data);
    if (!result.updated) {
      const statusMap = {
        not_found: 404,
        invalid_time: 400,
        conflict: 409,
      } as const;
      const statusCode = result.errorType ? statusMap[result.errorType] : 400;

      res.status(statusCode).json({
        success: false,
        message: result.message ?? 'Gagal memperbarui jadwal kelas',
        ...(result.conflicts ? { data: { conflicts: result.conflicts } } : {}),
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Jadwal kelas berhasil diperbarui',
      data: result.data,
    });
  }

  static async delete(req: Request, res: Response): Promise<void> {
    const paramParse = classIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID kelas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ClassService.deleteClass(paramParse.data.id);
    if (!result.deleted) {
      if (result.reason === 'in_use') {
        res.status(409).json({
          success: false,
          message: 'Jadwal kelas tidak dapat dihapus karena sudah memiliki siswa terdaftar',
        });
        return;
      }

      res.status(404).json({
        success: false,
        message: 'Jadwal kelas tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Jadwal kelas berhasil dihapus',
    });
  }
}
