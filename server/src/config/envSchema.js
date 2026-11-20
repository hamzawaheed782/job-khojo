import { z } from 'zod';

/**
 * Zod schema for all environment variables.
 * Exported separately so tests can import the schema without triggering
 * the validation side-effect in env.js.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL'),
  APP_NAME: z.string().default('JobKhoj'),

  // Database
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

  // Auth
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .transform(v => v === 'true')
    .default('false'),
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  GOOGLE_CALLBACK_URL: z.string().url('GOOGLE_CALLBACK_URL must be a valid URL'),

  // LLMs
  GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY is required'),
  GROQ_MODEL: z.string().default('openai/gpt-oss-120b'),
  GEMINI_API_KEY: z.string().min(1, 'GEMINI_API_KEY is required'),
  GEMINI_MODEL: z.string().min(1, 'GEMINI_MODEL is required'),

  // Pinecone
  PINECONE_API_KEY: z.string().min(1, 'PINECONE_API_KEY is required'),
  PINECONE_INDEX_NAME: z.string().default('lucknow-jobs'),
  PINECONE_INDEX_HOST: z.string().url('PINECONE_INDEX_HOST must be a valid URL'),
  PINECONE_NAMESPACE: z.string().default('jobs'),

  // Job APIs — only used when ALLOW_LIVE_INGEST=true; warn on startup if missing.
  JSEARCH_API_KEY: z.string().optional().default(''),
  JSEARCH_API_HOST: z.string().default('jsearch.p.rapidapi.com'),
  SERPAPI_API_KEY: z.string().optional().default(''),
  THEIRSTACK_API_KEY: z.string().optional().default(''),

  // Pipeline
  INGEST_CRON: z.string().default('0 7 * * *'),
  INGEST_TIMEZONE: z.string().default('Asia/Kolkata'),
  JOB_TTL_DAYS: z.coerce.number().int().positive().default(5),
  MATCH_TOP_K: z.coerce.number().int().positive().default(20),
  MATCH_MIN_PERCENT: z.coerce.number().int().min(0).max(100).default(35),
  ALLOW_LIVE_INGEST: z
    .string()
    .transform(v => v === 'true')
    .default('false'),
  INTERNAL_API_KEY: z.string().optional().default(''),
});
