// Load .env FIRST — must be the first import so env.js validation sees the values.
// With ESM, 'dotenv/config' is evaluated before other sibling imports.
import 'dotenv/config';

import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

async function start() {
  try {
    await connectDB();
    app.listen(env.PORT, () => {
      console.log(
        `✅ ${env.APP_NAME} server running on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
