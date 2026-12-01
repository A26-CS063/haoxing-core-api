import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import {
  createStudentSchema,
  studentIdParamSchema,
  studentQuerySchema,
  updateStudentSchema,
} from './students.schema.js';
import { StudentService } from './students.service.js';

export class StudentController {
  static async getAll(req: Request, res: Response): Promise<void> {
    const queryParse = studentQuerySchema.safeParse(req.query);

    if (!queryParse.success) {
      res.status(400).json({
        success: false,
        message: 'Parameter filter siswa tidak valid',
        errors: queryParse.error.flatten().fieldErrors,
      });
      return;
    }

    const result = await StudentService.getAllStudents(queryParse.data);

    res.status(200).json({
      success: true,
      message: 'Daftar siswa berhasil diambil',
      data: result,
    });
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const paramParse = studentIdParamSchema.safeParse(req.params);

    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID siswa tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const student = await StudentService.getStudentById(paramParse.data.id);

    if (!student) {
      res.status(404).json({
        success: false,
        message: 'Data siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Detail data siswa berhasil diambil',
      data: student,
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

    const bodyParse = createStudentSchema.safeParse(req.body);

    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi data siswa gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const newStudent = await StudentService.createStudent(bodyParse.data, req.user.userId);

    res.status(201).json({
      success: true,
      message: 'Data siswa berhasil ditambahkan',
      data: newStudent,
    });
  }

  static async update(req: AuthenticatedRequest, res: Response): Promise<void> {
    const paramParse = studentIdParamSchema.safeParse(req.params);

    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID siswa tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const bodyParse = updateStudentSchema.safeParse(req.body);

    if (!bodyParse.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi pembaruan data siswa gagal',
        errors: bodyParse.error.flatten().fieldErrors,
      });
      return;
    }

    const updatedStudent = await StudentService.updateStudent(paramParse.data.id, bodyParse.data);

    if (!updatedStudent) {
      res.status(404).json({
        success: false,
        message: 'Data siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data siswa berhasil diperbarui',
      data: updatedStudent,
    });
  }

  static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    const paramParse = studentIdParamSchema.safeParse(req.params);

    if (!paramParse.success) {
      res.status(400).json({
        success: false,
        message: 'ID siswa tidak valid',
        errors: paramParse.error.flatten().fieldErrors,
      });
      return;
    }

    const deletedStudent = await StudentService.deleteStudent(paramParse.data.id);

    if (!deletedStudent) {
      res.status(404).json({
        success: false,
        message: 'Data siswa tidak ditemukan',
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Data siswa berhasil dihapus',
      data: deletedStudent,
    });
  }
}
