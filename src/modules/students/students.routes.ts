import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { StudentController } from './students.controller.js';

const router = Router();

// All student endpoints require authentication
router.use(authenticateJWT);

// Read access for admin, pemilik, and laoshi
router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), StudentController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik', 'laoshi']), StudentController.getById);

// Write/mutation access for admin, pemilik, and laoshi
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), StudentController.create);
router.patch('/:id', requireRole(['admin', 'pemilik', 'laoshi']), StudentController.update);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), StudentController.delete);

export default router;
