import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ReviewsController } from './reviews.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik']), ReviewsController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik']), ReviewsController.getById);
router.post('/', requireRole(['admin']), ReviewsController.create);
router.patch('/:id', requireRole(['admin']), ReviewsController.update);
router.delete('/:id', requireRole(['admin']), ReviewsController.delete);

export default router;
