import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { AssessmentsController } from './assessments.controller.js';

const router = Router();

router.use(authenticateJWT);

// Internal AI evaluation endpoints (Shuo 1-5 & HSK 1-4B)
router.post('/predict-level', requireRole(['admin']), AssessmentsController.predictLevel);
router.post('/predict-hsk', requireRole(['admin']), AssessmentsController.predictHsk);

// Assessment CRUD & Laoshi Validation
router.get('/', requireRole(['admin', 'pemilik']), AssessmentsController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), AssessmentsController.getById);
router.post('/', requireRole(['admin']), AssessmentsController.create);
router.patch('/:id', requireRole(['admin']), AssessmentsController.update);
router.delete('/:id', requireRole(['admin']), AssessmentsController.delete);

export default router;
