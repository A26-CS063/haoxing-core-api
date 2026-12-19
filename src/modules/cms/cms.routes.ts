import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { CmsController } from './cms.controller.js';
import { parseCmsImageUpload } from './cms.upload.js';

const router = Router();

// Public landing page content endpoint
router.get('/content', CmsController.getContent);

// CMS update endpoint (admin & pemilik allowed, laoshi rejected with 403)
router.put(
  '/content',
  authenticateJWT,
  requireRole(['admin', 'pemilik']),
  CmsController.putContent
);

// CMS image upload endpoints (Cloudinary; admin & pemilik allowed, laoshi rejected with 403)
router.post(
  '/image',
  authenticateJWT,
  requireRole(['admin', 'pemilik']),
  parseCmsImageUpload,
  CmsController.uploadImage
);
router.post(
  '/upload',
  authenticateJWT,
  requireRole(['admin', 'pemilik']),
  parseCmsImageUpload,
  CmsController.uploadImage
);

// Optional CMS image deletion endpoint (Cloudinary)
router.delete(
  '/image',
  authenticateJWT,
  requireRole(['admin', 'pemilik']),
  CmsController.deleteImage
);

export default router;
