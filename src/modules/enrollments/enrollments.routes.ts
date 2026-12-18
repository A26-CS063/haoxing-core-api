import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { EnrollmentController } from './enrollments.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), EnrollmentController.getAll);
router.get(
  '/check-conflict',
  requireRole(['admin', 'pemilik', 'laoshi']),
  EnrollmentController.checkConflict
);
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), EnrollmentController.create);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), EnrollmentController.delete);

export default router;
