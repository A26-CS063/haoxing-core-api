import { Router } from 'express';
import { faqLimiter } from '../../middlewares/rateLimit.middleware.js';
import { ProgramController } from '../programs/programs.controller.js';
import { ClassController } from '../classes/classes.controller.js';
import { FaqController } from '../faq/faq.controller.js';

const router = Router();

// Public Landing Page endpoints (No authentication required)
router.get('/programs', ProgramController.getPublicPrograms);
router.get('/classes', ClassController.getPublicClasses);
router.post('/faq', faqLimiter, FaqController.ask);

export default router;
