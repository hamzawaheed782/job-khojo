// Load .env FIRST — must be the first import so env.js validation sees the values.
// With ESM, 'dotenv/config' is evaluated before other sibling imports.
import 'dotenv/config';

import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { startScheduler } from './services/ingest/scheduler.js';

app.set('trust proxy', 1);

async function start() {
  try {
    await connectDB();
    app.listen(env.PORT, () => {
      console.log(
        `✅ ${env.APP_NAME} server running on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
    });
    // Start daily ingest scheduler after server is up
    startScheduler();
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
