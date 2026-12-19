import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../../types/auth.types.js';
import {
  cmsDeleteImageSchema,
  cmsUploadBodySchema,
  MAX_CMS_BODY_BYTES,
  siteContentSchema,
  validateUploadedImageFile,
} from './cms.schema.js';
import { CmsService, CmsUploadError } from './cms.service.js';

export class CmsController {
  static async getContent(_req: Request, res: Response): Promise<void> {
    const content = await CmsService.getContent();

    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).json({
      success: true,
      message: 'Isi website berhasil diambil',
      data: content,
    });
  }

  static async putContent(req: AuthenticatedRequest, res: Response): Promise<void> {
    const bodyBytes = Buffer.byteLength(JSON.stringify(req.body ?? {}), 'utf8');
    if (bodyBytes > MAX_CMS_BODY_BYTES) {
      res.status(413).json({
        success: false,
        message: 'Ukuran body melebihi batas maksimum 500 KB',
      });
      return;
    }

    const bodyParse = siteContentSchema.safeParse(req.body);
    if (!bodyParse.success) {
      const errorList = bodyParse.error.issues.map((issue) => {
        const fieldPath = issue.path.length > 0 ? issue.path.join('.') : 'body';
        return `${fieldPath}: ${issue.message}`;
      });

      res.status(400).json({
        success: false,
        message: `Validasi isi website gagal: ${errorList[0] ?? 'Format tidak sesuai'}`,
        errors: errorList,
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

    const savedContent = await CmsService.upsertContent(bodyParse.data, adminUserId);
    res.status(200).json({
      success: true,
      message: 'Isi website berhasil disimpan',
      data: savedContent,
    });
  }

  static async uploadImage(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user?.userId) {
      res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'File gambar wajib diunggah pada field "image"',
      });
      return;
    }

    const fileCheck = validateUploadedImageFile(req.file);
    if (!fileCheck.valid) {
      res.status(400).json({
        success: false,
        message: fileCheck.message,
      });
      return;
    }

    const bodyParse = cmsUploadBodySchema.safeParse(req.body ?? {});
    if (!bodyParse.success) {
      const errorList = bodyParse.error.issues.map((issue) => {
        const fieldPath = issue.path.length > 0 ? issue.path.join('.') : 'body';
        return `${fieldPath}: ${issue.message}`;
      });

      res.status(400).json({
        success: false,
        message: `Validasi upload gambar gagal: ${errorList[0] ?? 'Format tidak sesuai'}`,
        errors: errorList,
      });
      return;
    }

    try {
      const uploaded = await CmsService.uploadImage(req.file.buffer, bodyParse.data.section);
      res.status(201).json({
        success: true,
        message: 'Gambar berhasil diunggah',
        data: uploaded,
      });
    } catch (error) {
      if (error instanceof CmsUploadError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }

      throw error;
    }
  }

  static async deleteImage(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.user?.userId) {
      res.status(401).json({
        success: false,
        message: 'Sesi pengguna tidak valid',
      });
      return;
    }

    const parsed = cmsDeleteImageSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: 'Validasi hapus gambar gagal',
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    try {
      const result = await CmsService.deleteImage(parsed.data);
      res.status(200).json({
        success: true,
        message: 'Gambar berhasil dihapus',
        data: result,
      });
    } catch (error) {
      if (error instanceof CmsUploadError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }

      throw error;
    }
  }
}
