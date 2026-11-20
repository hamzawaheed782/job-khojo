import { config } from 'dotenv';
import { envSchema } from './envSchema.js';

// Load .env file (no-op if missing; never overwrites already-set vars).
// Called here so any import of env.js gets a fully-loaded process.env.
// In tests, vitest.config.js injects the required vars before any module loads,
// so dotenv is effectively a no-op.
config();

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const lines = result.error.errors
    .map(e => `  • ${e.path.join('.')}: ${e.message}`)
    .join('\n');
  console.error(`\n❌ Environment validation failed:\n${lines}\n`);
  process.exit(1);
}

export const env = result.data;

// Warn about missing job API keys outside test mode
if (env.NODE_ENV !== 'test') {
  const missingJobKeys = ['JSEARCH_API_KEY', 'SERPAPI_API_KEY', 'THEIRSTACK_API_KEY'].filter(
    k => !process.env[k]
  );
  if (missingJobKeys.length) {
    console.warn(
      `⚠️  Missing job API keys (${missingJobKeys.join(', ')}). ` +
        'Set them in server/.env before enabling live ingestion.'
    );
  }
}
