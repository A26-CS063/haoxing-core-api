import { Router } from 'express';
import { ProgramController } from '../programs/programs.controller.js';
import { ClassController } from '../classes/classes.controller.js';

const router = Router();

// Public Landing Page endpoints (No authentication required)
router.get('/programs', ProgramController.getPublicPrograms);
router.get('/classes', ClassController.getPublicClasses);

export default router;
