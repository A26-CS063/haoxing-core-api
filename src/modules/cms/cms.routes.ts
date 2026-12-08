import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { CmsController } from './cms.controller.js';
import { parseCmsImageUpload } from './cms.upload.js';

const router = Router();

// Public landing page content endpoint
router.get('/content', CmsController.getContent);

// Admin-only CMS update endpoint (pemilik is explicitly rejected with 403)
router.put('/content', authenticateJWT, requireRole(['admin']), CmsController.putContent);

// Admin-only CMS image upload endpoint (Cloudinary)
router.post(
  '/upload',
  authenticateJWT,
  requireRole(['admin']),
  parseCmsImageUpload,
  CmsController.uploadImage
);

export default router;
