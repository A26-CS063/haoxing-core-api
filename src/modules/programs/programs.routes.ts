import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ProgramController } from './programs.controller.js';

const router = Router();

router.use(authenticateJWT);

// Reference sub-resources for class scheduling (Teachers & Periods CRUD)
router.get('/teachers', requireRole(['admin', 'pemilik']), ProgramController.getTeachers);
router.get('/teachers/:id', requireRole(['admin', 'pemilik']), ProgramController.getTeacherById);
router.post('/teachers', requireRole(['admin']), ProgramController.createTeacher);
router.patch('/teachers/:id', requireRole(['admin']), ProgramController.updateTeacher);
router.delete('/teachers/:id', requireRole(['admin']), ProgramController.deleteTeacher);

router.get('/periods', requireRole(['admin', 'pemilik']), ProgramController.getPeriods);
router.get('/periods/:id', requireRole(['admin', 'pemilik']), ProgramController.getPeriodById);
router.post('/periods', requireRole(['admin']), ProgramController.createPeriod);
router.patch('/periods/:id', requireRole(['admin']), ProgramController.updatePeriod);
router.delete('/periods/:id', requireRole(['admin']), ProgramController.deletePeriod);

// Program CRUD
router.get('/', requireRole(['admin', 'pemilik']), ProgramController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), ProgramController.getById);
router.post('/', requireRole(['admin']), ProgramController.create);
router.patch('/:id', requireRole(['admin']), ProgramController.update);
router.delete('/:id', requireRole(['admin']), ProgramController.delete);

export default router;
