import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import {
  checkConflictQuerySchema,
  createEnrollmentSchema,
  enrollmentIdParamSchema,
  enrollmentQuerySchema,
} from './enrollments.schema.js';
import { EnrollmentService } from './enrollments.service.js';

export class EnrollmentController {
  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = enrollmentQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter pendaftaran kelas tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await EnrollmentService.getAllEnrollments(queryParse.data);
    res.status(200).json({
      success: true,
      message: 'Daftar pendaftaran kelas berhasil diambil',
      data: result,
    });
  }

  static async checkConflict(req: Request, res: Response): Promise<void> {
    const queryParse = checkConflictQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter pengecekan bentrok tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const check = await EnrollmentService.checkEligibilityAndConflicts(
      queryParse.data.studentId,
      queryParse.data.classId
    );

    if (!check.found || !check.result) {
      const msg =
        check.missing === 'student' ? 'Data siswa tidak ditemukan' : 'Jadwal kelas tidak ditemukan';
      res.status(404).json({
        success: false,
        message: msg,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: check.result.eligible
        ? 'Siswa memenuhi kuota dan tidak memiliki jadwal bentrok'
        : 'Terdeteksi kendala kuota atau bentrok jadwal',
      data: check.result,
    });
  }

  static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Akses ditolak: Pengguna tidak terautentikasi',
      });
      return;
    }

    const bodyParse = createEnrollmentSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pendaftaran kelas gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const result = await EnrollmentService.createEnrollment(bodyParse.data, req.user.userId);

      if (!result.enrolled) {
        const statusCode = result.errorType === 'conflict' ? 409 : 404;
        res.status(statusCode).json({
          success: false,
          message: result.message ?? 'Pendaftaran ke kelas gagal',
          ...(result.conflicts ? { data: { conflicts: result.conflicts } } : {}),
        });
        return;
      }

      res.status(201).json({
        success: true,
        message: 'Siswa berhasil didaftarkan ke kelas',
        data: result.data,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'QUOTA_FULL_CONCURRENT') {
        res.status(409).json({
          success: false,
          message: 'Kuota kelas sudah penuh',
        });
        return;
      }

      if (error instanceof Error && error.message === 'INVALID_REGISTRATION_ITEM') {
        res.status(400).json({
          success: false,
          message: 'Item pendaftaran tidak sesuai dengan data siswa',
        });
        return;
      }

      throw error;
    }
  }

  static async delete(req: Request, res: Response): Promise<void> {
    const paramParse = enrollmentIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pendaftaran kelas tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deleted = await EnrollmentService.deleteEnrollment(paramParse.data.id);
    if (!deleted) {
      res.status(404).json({
        success: false,
        message: 'Data pendaftaran kelas tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Pendaftaran kelas berhasil dibatalkan',
    });
  }
}
