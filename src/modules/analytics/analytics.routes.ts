import { Router } from 'express';
import { authenticateJWT, requireRole } from '../../middlewares/auth.middleware.js';
import { AnalyticsController } from './analytics.controller.js';

const router = Router();

router.use(authenticateJWT);

router.get(
  '/overview',
  requireRole(['admin', 'pemilik', 'laoshi']),
  AnalyticsController.getOverview
);
router.get(
  '/students',
  requireRole(['admin', 'pemilik', 'laoshi']),
  AnalyticsController.getStudents
);
router.get('/classes', requireRole(['admin', 'pemilik', 'laoshi']), AnalyticsController.getClasses);
router.get(
  '/assessments',
  requireRole(['admin', 'pemilik', 'laoshi']),
  AnalyticsController.getAssessments
);
router.get('/reviews', requireRole(['admin', 'pemilik', 'laoshi']), AnalyticsController.getReviews);
router.get('/finance', requireRole(['admin', 'pemilik']), AnalyticsController.getFinance);

export default router;
