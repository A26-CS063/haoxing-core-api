import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { EnrollmentController } from './enrollments.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik']), EnrollmentController.getAll);
router.get(
  '/check-conflict',
  requireRole(['admin', 'pemilik']),
  EnrollmentController.checkConflict
);
router.post('/', requireRole(['admin']), EnrollmentController.create);
router.delete('/:id', requireRole(['admin']), EnrollmentController.delete);

export default router;
