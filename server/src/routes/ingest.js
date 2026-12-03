/**
 * routes/ingest.js
 *
 * Manual ingest trigger — only usable with the INTERNAL_API_KEY header.
 * Guards: ALLOW_LIVE_INGEST=true + X-Internal-Key matches env.INTERNAL_API_KEY.
 *
 * POST /api/ingest/trigger
 */

import { Router } from 'express';
import { runIngest } from '../services/ingest/orchestrator.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

const router = Router();

/** Internal-key guard middleware */
function requireInternalKey(req, res, next) {
  const key = req.headers['x-internal-key'];
  if (!key || key !== env.INTERNAL_API_KEY) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Invalid or missing internal API key');
  }
  next();
}

/**
 * POST /api/ingest/trigger
 * Runs a full ingest cycle synchronously and returns the IngestRun summary.
 * Requires X-Internal-Key header matching INTERNAL_API_KEY.
 */
router.post('/trigger', requireInternalKey, async (req, res, next) => {
  try {
    const run = await runIngest();
    return sendSuccess(res, { run });
  } catch (err) {
    if (
      err.message.includes('disabled') ||
      err.message.includes('already in progress')
    ) {
      return sendError(res, 409, 'INGEST_CONFLICT', err.message);
    }
    next(err);
  }
});

export default router;
