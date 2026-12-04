import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if present (works both from apps/api and monorepo root)
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  API_BASE_URL: z.string().default('http://localhost:4000'),
  AGENCY_APP_URL: z.string().default('http://localhost:5173'),
  RETAIL_APP_URL: z.string().default('http://localhost:5174'),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().optional(),

  JWT_ACCESS_SECRET: z.string().min(16).default('vyapaarlens-dev-access-secret-key-2026'),
  JWT_REFRESH_SECRET: z.string().min(16).default('vyapaarlens-dev-refresh-secret-key-2026'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().default(30),
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(10),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().default(400),

  PLATFORM_ADMIN_NAME: z.string().default('VyapaarLens Platform Admin'),
  PLATFORM_ADMIN_EMAIL: z.string().email().default('admin@vyapaarlens.in'),
  PLATFORM_ADMIN_PASSWORD: z.string().default('ChangeMe!Admin123'),

  REDIS_URL: z.string().optional().default(''),
  ENABLE_BULLMQ: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  AI_DEFAULT_PROVIDER: z.enum(['none', 'openai', 'gemini', 'anthropic']).default('none'),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.0-flash'),
  ANTHROPIC_API_KEY: z.string().optional().default(''),
  ANTHROPIC_MODEL: z.string().default('claude-3-5-haiku-latest'),

  WHATSAPP_PROVIDER: z.enum(['simulated', 'whatsapp_cloud']).default('simulated'),
  WHATSAPP_CLOUD_API_TOKEN: z.string().optional().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional().default(''),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(''),

  EMAIL_PROVIDER: z.enum(['simulated', 'resend', 'ses']).default('simulated'),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('VyapaarLens <noreply@vyapaarlens.in>'),

  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),

  N8N_WEBHOOK_BASE_URL: z.string().optional().default(''),
  N8N_API_KEY: z.string().optional().default(''),
});

export const env = envSchema.parse(process.env);

export const allowedOrigins = env.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export function getIntegrationStatus() {
  return {
    database: { connected: true, provider: 'postgresql' },
    redisBullMq: {
      configured: Boolean(env.REDIS_URL && env.ENABLE_BULLMQ),
      mode: env.REDIS_URL && env.ENABLE_BULLMQ ? 'bullmq_redis' : 'in_process_fallback',
    },
    ai: {
      defaultProvider: env.AI_DEFAULT_PROVIDER,
      configuredProviders: [
        env.OPENAI_API_KEY ? 'openai' : null,
        env.GEMINI_API_KEY ? 'gemini' : null,
        env.ANTHROPIC_API_KEY ? 'anthropic' : null,
      ].filter(Boolean),
      deterministicFallbackActive: true,
    },
    whatsapp: {
      provider:
        env.WHATSAPP_PROVIDER === 'whatsapp_cloud' &&
        env.WHATSAPP_CLOUD_API_TOKEN &&
        env.WHATSAPP_PHONE_NUMBER_ID
          ? 'whatsapp_cloud'
          : 'simulated',
      liveConnected: Boolean(
        env.WHATSAPP_PROVIDER === 'whatsapp_cloud' &&
          env.WHATSAPP_CLOUD_API_TOKEN &&
          env.WHATSAPP_PHONE_NUMBER_ID
      ),
    },
    email: {
      provider:
        env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY ? 'resend' : 'simulated',
      liveConnected: Boolean(env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY),
    },
    storage: {
      provider: env.STORAGE_PROVIDER,
    },
    n8n: {
      configured: Boolean(env.N8N_WEBHOOK_BASE_URL),
    },
  };
}
