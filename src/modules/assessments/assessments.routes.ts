import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { AssessmentsController } from './assessments.controller.js';

const router = Router();

router.use(authenticateJWT);

// Internal AI evaluation endpoints (Shuo 1-5 & HSK 1-4B)
router.post(
  '/predict-level',
  requireRole(['admin', 'pemilik', 'laoshi']),
  AssessmentsController.predictLevel
);
router.post(
  '/predict-hsk',
  requireRole(['admin', 'pemilik', 'laoshi']),
  AssessmentsController.predictHsk
);

// Assessment CRUD & Laoshi Validation
router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), AssessmentsController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik', 'laoshi']), AssessmentsController.getById);
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), AssessmentsController.create);
router.patch('/:id', requireRole(['admin', 'pemilik', 'laoshi']), AssessmentsController.update);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), AssessmentsController.delete);

export default router;
