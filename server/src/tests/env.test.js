import { describe, it, expect } from 'vitest';
import { envSchema } from '../config/envSchema.js';

// Minimal valid env that satisfies the schema
const validEnv = {
  NODE_ENV: 'test',
  PORT: '5001',
  CLIENT_URL: 'http://localhost:5173',
  APP_NAME: 'JobKhoj',
  MONGODB_URI: 'mongodb://localhost:27017/jobkhoj-test',
  JWT_SECRET: 'test-jwt-secret-at-least-32-characters-long!!',
  JWT_EXPIRES_IN: '7d',
  COOKIE_SECURE: 'false',
  GOOGLE_CLIENT_ID: 'test-google-client-id',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  GOOGLE_CALLBACK_URL: 'http://localhost:5001/api/auth/google/callback',
  GROQ_API_KEY: 'test-groq-api-key',
  GROQ_MODEL: 'test-model',
  GEMINI_API_KEY: 'test-gemini-api-key',
  GEMINI_MODEL: 'gemini-1.5-flash',
  PINECONE_API_KEY: 'test-pinecone-api-key',
  PINECONE_INDEX_HOST: 'https://test.pinecone.io',
};

describe('envSchema', () => {
  it('accepts a fully valid env', () => {
    const result = envSchema.safeParse(validEnv);
    expect(result.success).toBe(true);
  });

  it('coerces PORT string to a number', () => {
    const result = envSchema.safeParse({ ...validEnv, PORT: '3000' });
    expect(result.success).toBe(true);
    expect(result.data.PORT).toBe(3000);
  });

  it('coerces COOKIE_SECURE "true" to boolean true', () => {
    const result = envSchema.safeParse({ ...validEnv, COOKIE_SECURE: 'true' });
    expect(result.success).toBe(true);
    expect(result.data.COOKIE_SECURE).toBe(true);
  });

  it('coerces ALLOW_LIVE_INGEST "true" to boolean true', () => {
    const result = envSchema.safeParse({ ...validEnv, ALLOW_LIVE_INGEST: 'true' });
    expect(result.success).toBe(true);
    expect(result.data.ALLOW_LIVE_INGEST).toBe(true);
  });

  it('applies JOB_TTL_DAYS default of 5', () => {
    const result = envSchema.safeParse(validEnv);
    expect(result.success).toBe(true);
    expect(result.data.JOB_TTL_DAYS).toBe(5);
  });

  it('rejects a missing MONGODB_URI', () => {
    // eslint-disable-next-line no-unused-vars
    const { MONGODB_URI: _uri, ...rest } = validEnv;
    const result = envSchema.safeParse(rest);
    expect(result.success).toBe(false);
    const paths = result.error.errors.map(e => e.path.join('.'));
    expect(paths).toContain('MONGODB_URI');
  });

  it('rejects JWT_SECRET shorter than 32 characters', () => {
    const result = envSchema.safeParse({ ...validEnv, JWT_SECRET: 'too-short' });
    expect(result.success).toBe(false);
    const paths = result.error.errors.map(e => e.path.join('.'));
    expect(paths).toContain('JWT_SECRET');
  });

  it('rejects an invalid CLIENT_URL', () => {
    const result = envSchema.safeParse({ ...validEnv, CLIENT_URL: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing GEMINI_MODEL', () => {
    // eslint-disable-next-line no-unused-vars
    const { GEMINI_MODEL: _model, ...rest } = validEnv;
    const result = envSchema.safeParse(rest);
    expect(result.success).toBe(false);
    const paths = result.error.errors.map(e => e.path.join('.'));
    expect(paths).toContain('GEMINI_MODEL');
  });

  it('allows missing job API keys (optional with default empty string)', () => {
    const result = envSchema.safeParse(validEnv); // no JSEARCH_API_KEY etc.
    expect(result.success).toBe(true);
    expect(result.data.JSEARCH_API_KEY).toBe('');
    expect(result.data.SERPAPI_API_KEY).toBe('');
    expect(result.data.THEIRSTACK_API_KEY).toBe('');
  });
});
