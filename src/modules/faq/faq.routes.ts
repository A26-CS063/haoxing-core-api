import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { faqLimiter } from '../../middlewares/rateLimit.middleware.js';
import { FaqController } from './faq.controller.js';

const router = Router();

router.use(authenticateJWT);

router.post('/', requireRole(['admin', 'pemilik']), faqLimiter, FaqController.ask);
router.get('/history', requireRole(['admin', 'pemilik']), FaqController.getHistories);
router.get('/history/:id', requireRole(['admin', 'pemilik']), FaqController.getHistoryById);
router.delete('/history/:id', requireRole(['admin']), FaqController.deleteHistory);

export default router;
