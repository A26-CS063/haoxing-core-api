import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ProgramController } from './programs.controller.js';

const router = Router();

router.use(authenticateJWT);

// Reference sub-resources for class scheduling (Teachers & Periods CRUD)
router.get('/teachers', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.getTeachers);
router.get(
  '/teachers/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.getTeacherById
);
router.post(
  '/teachers',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.createTeacher
);
router.patch(
  '/teachers/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.updateTeacher
);
router.delete(
  '/teachers/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.deleteTeacher
);

router.get('/periods', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.getPeriods);
router.get(
  '/periods/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.getPeriodById
);
router.post(
  '/periods',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.createPeriod
);
router.patch(
  '/periods/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.updatePeriod
);
router.delete(
  '/periods/:id',
  requireRole(['admin', 'pemilik', 'laoshi']),
  ProgramController.deletePeriod
);

// Program CRUD
router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.getById);
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.create);
router.patch('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.update);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ProgramController.delete);

export default router;
