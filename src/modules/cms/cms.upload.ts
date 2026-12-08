import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import {
  ALLOWED_CMS_IMAGE_MIME_TYPES,
  AllowedCmsImageMimeType,
  MAX_CMS_IMAGE_BYTES,
  normalizeImageMimeType,
} from './cms.schema.js';

class CmsUploadValidationError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'CmsUploadValidationError';
  }
}

const cmsImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CMS_IMAGE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const normalizedMime = normalizeImageMimeType(file.mimetype);
    if (!ALLOWED_CMS_IMAGE_MIME_TYPES.includes(normalizedMime as AllowedCmsImageMimeType)) {
      cb(
        new CmsUploadValidationError(
          400,
          'Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP'
        )
      );
      return;
    }

    cb(null, true);
  },
});

export function parseCmsImageUpload(req: Request, res: Response, next: NextFunction): void {
  cmsImageUpload.single('image')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          success: false,
          message: 'Ukuran gambar melebihi batas maksimum 4 MB',
        });
        return;
      }

      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({
          success: false,
          message: 'Field file harus bernama "image" dan hanya boleh 1 file',
        });
        return;
      }

      res.status(400).json({
        success: false,
        message: 'Gagal memproses file gambar yang diunggah',
      });
      return;
    }

    if (err instanceof CmsUploadValidationError) {
      res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
      return;
    }

    if (err instanceof Error && err.message.startsWith('Multipart:')) {
      res.status(400).json({
        success: false,
        message: 'Header multipart/form-data tidak valid',
      });
      return;
    }

    next(err);
  });
}
