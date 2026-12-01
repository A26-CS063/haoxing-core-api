import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ClassController } from './classes.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik']), ClassController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), ClassController.getById);
router.post('/', requireRole(['admin']), ClassController.create);
router.patch('/:id', requireRole(['admin']), ClassController.update);
router.delete('/:id', requireRole(['admin']), ClassController.delete);

export default router;
