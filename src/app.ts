import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { swaggerSpec, swaggerUiOptions } from './config/swagger.js';
import authRoutes from './modules/auth/auth.routes.js';
import assessmentRoutes from './modules/assessments/assessments.routes.js';
import studentRoutes from './modules/students/students.routes.js';
import programRoutes from './modules/programs/programs.routes.js';
import classRoutes from './modules/classes/classes.routes.js';
import cmsRoutes from './modules/cms/cms.routes.js';
import enrollmentRoutes from './modules/enrollments/enrollments.routes.js';
import faqRoutes from './modules/faq/faq.routes.js';
import financeRoutes from './modules/finance/finance.routes.js';
import publicRoutes from './modules/public/public.routes.js';
import reviewsRoutes from './modules/reviews/reviews.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import exportRoutes from './modules/export/export.routes.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { generalLimiter } from './middlewares/rateLimit.middleware.js';
import { requestTelemetryMiddleware } from './middlewares/telemetry.middleware.js';

const app = express();

const allowedOrigins = env.CORS_ORIGIN
  ? env.CORS_ORIGIN.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  : [];

app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors(
    allowedOrigins.length > 0
      ? {
          origin: allowedOrigins,
          credentials: true,
        }
      : undefined
  )
);
app.use(morgan('dev'));
app.use(requestTelemetryMiddleware);
// Allow up to 600kb JSON body on /api/v1/cms so CmsController can enforce its 500 KB limit cleanly
app.use('/api/v1/cms', generalLimiter, express.json({ limit: '600kb' }), cmsRoutes);
app.use(express.json({ limit: '100kb' }));
app.use('/api/v1', generalLimiter);

// Root / Welcome Endpoint
app.get('/', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to Haoxing Core API',
    version: '1.0.0',
    healthCheck: '/api/v1/health',
    apiDocumentation: '/api-docs',
  });
});

// Health Check Endpoint
app.get('/api/v1/health', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: 'Success connected to database',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server berjalan tetapi gagal terhubung ke database Neon',
      error: error instanceof Error ? error.message : 'Unknown database error',
    });
  }
});

// Swagger API Documentation (Vercel-Ready)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerUiOptions));

// API Routes
app.use('/api/v1/public', publicRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/assessments', assessmentRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/programs', programRoutes);
app.use('/api/v1/classes', classRoutes);
app.use('/api/v1/enrollments', enrollmentRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/reviews', reviewsRoutes);
app.use('/api/v1/faq', faqRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/analytics', generalLimiter, analyticsRoutes);
app.use('/api/v1/export', exportRoutes);
app.use('/api/export', generalLimiter, exportRoutes);

// Global Error Handler
app.use(errorHandler);

export default app;
