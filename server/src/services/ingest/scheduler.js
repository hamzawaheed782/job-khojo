/**
 * services/ingest/scheduler.js
 *
 * Registers the daily ingest cron job (default: 07:00 IST every day).
 * Uses node-cron. Runs INGEST_CRON from env (default: "0 7 * * *").
 *
 * Call startScheduler() once from server/src/index.js after DB connects.
 */

import cron from 'node-cron';
import { runIngest } from './orchestrator.js';
import { env } from '../../config/env.js';

let _task = null;

/**
 * Start the daily ingestion scheduler.
 * Safe to call multiple times — only registers once.
 */
export function startScheduler() {
  if (_task) return; // already running

  if (!cron.validate(env.INGEST_CRON)) {
    console.error(`[scheduler] Invalid INGEST_CRON expression: "${env.INGEST_CRON}"`);
    return;
  }

  _task = cron.schedule(
    env.INGEST_CRON,
    async () => {
      console.log(`[scheduler] Starting daily ingest (${new Date().toISOString()})`);
      try {
        const run = await runIngest();
        console.log(
          `[scheduler] Ingest done — newJobs: ${run?.newJobs ?? '?'}, ` +
          `expiredRemoved: ${run?.expiredRemoved ?? '?'}`
        );
      } catch (err) {
        console.error(`[scheduler] Ingest failed: ${err.message}`);
      }
    },
    { timezone: env.INGEST_TIMEZONE }
  );

  console.log(
    `[scheduler] Daily ingest scheduled — cron: "${env.INGEST_CRON}", tz: "${env.INGEST_TIMEZONE}"`
  );
}

/** Stop the scheduler (for clean shutdown). */
export function stopScheduler() {
  if (_task) {
    _task.stop();
    _task = null;
  }
}
