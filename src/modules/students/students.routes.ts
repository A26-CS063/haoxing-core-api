import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { StudentController } from './students.controller.js';

const router = Router();

// All student endpoints require authentication
router.use(authenticateJWT);

// Read access for both admin and pemilik
router.get('/', requireRole(['admin', 'pemilik']), StudentController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), StudentController.getById);

// Write/mutation access strictly restricted to admin
router.post('/', requireRole(['admin']), StudentController.create);
router.patch('/:id', requireRole(['admin']), StudentController.update);
router.delete('/:id', requireRole(['admin']), StudentController.delete);

export default router;
