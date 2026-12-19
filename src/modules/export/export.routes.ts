import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ExportController } from './export.controller.js';

const router = Router();

router.use(authenticateJWT);

// Data Science clean dataset ZIP export (strictly restricted to admin & pemilik)
router.get('/dataset', requireRole(['admin', 'pemilik']), ExportController.downloadCleanDatasetZip);

export default router;
