import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Allow up to 2 minutes for hooks — mongodb-memory-server downloads a binary on first run.
    hookTimeout: 120_000,
    testTimeout: 30_000,
    // Set all required env vars before any module is loaded so env.js validation passes
    env: {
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
      GROQ_MODEL: 'test-groq-model',
      GEMINI_API_KEY: 'test-gemini-api-key',
      GEMINI_MODEL: 'gemini-1.5-flash',
      PINECONE_API_KEY: 'test-pinecone-api-key',
      PINECONE_INDEX_NAME: 'lucknow-jobs',
      PINECONE_INDEX_HOST: 'https://test.pinecone.io',
      PINECONE_NAMESPACE: 'jobs',
      JSEARCH_API_KEY: 'test-jsearch-key',
      JSEARCH_API_HOST: 'jsearch.p.rapidapi.com',
      SERPAPI_API_KEY: 'test-serpapi-key',
      THEIRSTACK_API_KEY: 'test-theirstack-key',
      INGEST_CRON: '0 7 * * *',
      INGEST_TIMEZONE: 'Asia/Kolkata',
      JOB_TTL_DAYS: '5',
      MATCH_TOP_K: '20',
      MATCH_MIN_PERCENT: '35',
      ALLOW_LIVE_INGEST: 'false',
      INTERNAL_API_KEY: 'test-internal-key',
    },
  },
});
