import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ClassController } from './classes.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), ClassController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ClassController.getById);
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), ClassController.create);
router.patch('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ClassController.update);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ClassController.delete);

export default router;
