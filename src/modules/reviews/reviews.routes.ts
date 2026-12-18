import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { ReviewsController } from './reviews.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get('/', requireRole(['admin', 'pemilik', 'laoshi']), ReviewsController.getAll);
router.get('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ReviewsController.getById);
router.post('/', requireRole(['admin', 'pemilik', 'laoshi']), ReviewsController.create);
router.patch('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ReviewsController.update);
router.delete('/:id', requireRole(['admin', 'pemilik', 'laoshi']), ReviewsController.delete);

export default router;
