import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.string().default('5000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi'),
  DIRECT_URL: z.string().optional(),
  JWT_SECRET: z.string().default('haoxing_secret_jwt_2026'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_SECRET: z.string().default('haoxing_refresh_jwt_secret_2026'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  REDIS_URL: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
  APP_URL: z.string().optional(),
  AI_SERVICE_URL: z.string().optional(),
  AI_FAQ_PATH: z.string().default('/api/v1/faq'),
  AI_PREDICT_LEVEL_PATH: z.string().default('/api/v1/predict-level'),
  AI_PREDICT_HSK_PATH: z.string().default('/api/v1/predict-hsk'),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().min(500).max(120000).default(35000),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().default('haoxing/cms'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('[ERROR] Konfigurasi .env tidak valid:', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
