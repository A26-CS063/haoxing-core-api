import { Request, Response } from 'express';
import {
  createPeriodSchema,
  createProgramSchema,
  createTeacherSchema,
  periodIdParamSchema,
  programIdParamSchema,
  programQuerySchema,
  teacherIdParamSchema,
  updatePeriodSchema,
  updateProgramSchema,
  updateTeacherSchema,
} from './programs.schema.js';
import { ProgramService } from './programs.service.js';

export class ProgramController {
  static async getPublicPrograms(req: Request, res: Response): Promise<void> {
    const queryParse = programQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter katalog program tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const programs = await ProgramService.getAllPrograms(queryParse.data, true);
    res.status(200).json({
      success: true,
      message: 'Katalog program aktif berhasil diambil',
      data: programs,
    });
  }

  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = programQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter program tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const programs = await ProgramService.getAllPrograms(queryParse.data, false);
    res.status(200).json({
      success: true,
      message: 'Daftar program berhasil diambil',
      data: programs,
    });
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const paramParse = programIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID program tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const program = await ProgramService.getProgramById(paramParse.data.id);
    if (!program) {
      res.status(404).json({
        success: false,
        message: 'Program tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail program berhasil diambil',
      data: program,
    });
  }

  static async create(req: Request, res: Response): Promise<void> {
    const bodyParse = createProgramSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi data program gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const created = await ProgramService.createProgram(bodyParse.data);
    res.status(201).json({
      success: true,
      message: 'Program baru berhasil ditambahkan',
      data: created,
    });
  }

  static async update(req: Request, res: Response): Promise<void> {
    const paramParse = programIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID program tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateProgramSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pembaruan program gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const updated = await ProgramService.updateProgram(paramParse.data.id, bodyParse.data);
    if (!updated) {
      res.status(404).json({
        success: false,
        message: 'Program tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data program berhasil diperbarui',
      data: updated,
    });
  }

  static async delete(req: Request, res: Response): Promise<void> {
    const paramParse = programIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID program tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ProgramService.deleteProgram(paramParse.data.id);
    if (!result.deleted) {
      if (result.reason === 'in_use') {
        res.status(409).json({
          success: false,
          message: 'Program tidak dapat dihapus karena masih memiliki kelas atau pendaftaran aktif',
        });
        return;
      }

      res.status(404).json({
        success: false,
        message: 'Program tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Program berhasil dihapus',
      data: result.data,
    });
  }

  static async getTeachers(_req: Request, res: Response): Promise<void> {
    const teachers = await ProgramService.getAllTeachers();
    res.status(200).json({
      success: true,
      message: 'Daftar pengajar berhasil diambil',
      data: teachers,
    });
  }

  static async getTeacherById(req: Request, res: Response): Promise<void> {
    const paramParse = teacherIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pengajar tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const teacher = await ProgramService.getTeacherById(paramParse.data.id);
    if (!teacher) {
      res.status(404).json({
        success: false,
        message: 'Data pengajar tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail pengajar berhasil diambil',
      data: teacher,
    });
  }

  static async createTeacher(req: Request, res: Response): Promise<void> {
    const bodyParse = createTeacherSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi data pengajar gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const created = await ProgramService.createTeacher(bodyParse.data);
    res.status(201).json({
      success: true,
      message: 'Pengajar baru berhasil ditambahkan',
      data: created,
    });
  }

  static async updateTeacher(req: Request, res: Response): Promise<void> {
    const paramParse = teacherIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pengajar tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateTeacherSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pembaruan data pengajar gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const updated = await ProgramService.updateTeacher(paramParse.data.id, bodyParse.data);
    if (!updated) {
      res.status(404).json({
        success: false,
        message: 'Data pengajar tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data pengajar berhasil diperbarui',
      data: updated,
    });
  }

  static async deleteTeacher(req: Request, res: Response): Promise<void> {
    const paramParse = teacherIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID pengajar tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ProgramService.deleteTeacher(paramParse.data.id);
    if (!result.deleted) {
      if (result.reason === 'in_use') {
        res.status(409).json({
          success: false,
          message:
            'Pengajar tidak dapat dihapus karena masih memiliki jadwal kelas atau riwayat penilaian',
        });
        return;
      }

      res.status(404).json({
        success: false,
        message: 'Data pengajar tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data pengajar berhasil dihapus',
      data: result.data,
    });
  }

  static async getPeriods(_req: Request, res: Response): Promise<void> {
    const periods = await ProgramService.getAllPeriods();
    res.status(200).json({
      success: true,
      message: 'Daftar periode kelas berhasil diambil',
      data: periods,
    });
  }

  static async getPeriodById(req: Request, res: Response): Promise<void> {
    const paramParse = periodIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID periode tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const period = await ProgramService.getPeriodById(paramParse.data.id);
    if (!period) {
      res.status(404).json({
        success: false,
        message: 'Data periode tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail periode berhasil diambil',
      data: period,
    });
  }

  static async createPeriod(req: Request, res: Response): Promise<void> {
    const bodyParse = createPeriodSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi data periode gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ProgramService.createPeriod(bodyParse.data);
    if (!result.created) {
      res.status(409).json({
        success: false,
        message: result.message,
      });
      return;
    }

    res.status(201).json({
      success: true,
      message: 'Periode baru berhasil ditambahkan',
      data: result.data,
    });
  }

  static async updatePeriod(req: Request, res: Response): Promise<void> {
    const paramParse = periodIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID periode tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updatePeriodSchema.safeParse(req.body);
    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pembaruan data periode gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ProgramService.updatePeriod(paramParse.data.id, bodyParse.data);
    if (!result.updated) {
      const statusCode =
        result.errorType === 'not_found' ? 404 : result.errorType === 'conflict' ? 409 : 400;
      res.status(statusCode).json({
        success: false,
        message: result.message,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data periode berhasil diperbarui',
      data: result.data,
    });
  }

  static async deletePeriod(req: Request, res: Response): Promise<void> {
    const paramParse = periodIdParamSchema.safeParse(req.params);
    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID periode tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await ProgramService.deletePeriod(paramParse.data.id);
    if (!result.deleted) {
      if (result.reason === 'in_use') {
        res.status(409).json({
          success: false,
          message:
            'Periode tidak dapat dihapus karena masih memiliki jadwal kelas atau pendaftaran siswa',
        });
        return;
      }

      res.status(404).json({
        success: false,
        message: 'Data periode tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data periode berhasil dihapus',
      data: result.data,
    });
  }
}
