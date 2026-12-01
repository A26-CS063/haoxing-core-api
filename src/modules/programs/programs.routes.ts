import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ProgramController } from './programs.controller.js';

const router = Router();

router.use(authenticateJWT);

// Reference sub-resources for class scheduling
router.get('/teachers', requireRole(['admin', 'pemilik']), ProgramController.getTeachers);
router.get('/periods', requireRole(['admin', 'pemilik']), ProgramController.getPeriods);

// Program CRUD
router.get('/', requireRole(['admin', 'pemilik']), ProgramController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), ProgramController.getById);
router.post('/', requireRole(['admin']), ProgramController.create);
router.patch('/:id', requireRole(['admin']), ProgramController.update);
router.delete('/:id', requireRole(['admin']), ProgramController.delete);

export default router;
