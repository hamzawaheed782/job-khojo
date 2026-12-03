/**
 * services/ingest/orchestrator.js
 *
 * Main ingestion pipeline — called by the scheduler and by the manual trigger.
 *
 * Flow:
 *   1. Create IngestRun record (status: running)
 *   2. For each provider: fetch → normalize → filter Lucknow → dedupe into Mongo
 *      - New job: insert + upsert to Pinecone
 *      - Duplicate: update expiresAt + merge sources[], count as duplicate
 *   3. Cleanup: delete Mongo docs where expiresAt < now → delete their Pinecone vectors
 *   4. Finalize IngestRun (status: done / failed)
 *
 * Guards:
 *   - ALLOW_LIVE_INGEST=false → throw immediately (no network calls)
 *   - Simple in-memory lock prevents concurrent runs
 */

import { Job } from '../../models/Job.js';
import { IngestRun } from '../../models/IngestRun.js';
import { Match } from '../../models/Match.js';
import { Application } from '../../models/Application.js';
import { upsertJobs, deleteJobs } from '../pinecone.js';
import { normalizeJob } from './normalizer.js';
import { fetchJSearch, normalizeJSearch } from './providers/jsearch.js';
import { fetchSerpApi, normalizeSerpApi } from './providers/serpapi.js';
import { fetchTheirStack, normalizeTheirStack } from './providers/theirstack.js';
import { env } from '../../config/env.js';
import { matchAllUsers } from '../matching.js';

/** Simple lock — prevents concurrent ingest runs */
let _running = false;

/**
 * Get today's date string in IST (Asia/Kolkata).
 */
function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

/**
 * Run one full ingestion cycle for a single provider.
 *
 * @param {string} name - Provider name ('jsearch' | 'serpapi' | 'theirstack')
 * @param {Function} fetchFn - Async function that returns raw API records
 * @param {Function} normalizeFn - Sync function that maps one raw record to our shape
 * @param {number} ttlDays - Job TTL from env
 * @returns {Promise<{ fetched, kept, droppedOutOfArea, error }>}
 */
async function runProvider(name, fetchFn, normalizeFn, ttlDays) {
  const stats = { fetched: 0, kept: 0, droppedOutOfArea: 0, error: null };

  let rawJobs;
  try {
    rawJobs = await fetchFn();
  } catch (err) {
    stats.error = err.message;
    return stats;
  }

  stats.fetched = rawJobs.length;
  const toUpsertPinecone = [];

  for (const raw of rawJobs) {
    const normalized = normalizeFn(raw);
    const { job, reason } = normalizeJob(normalized);

    if (!job) {
      if (reason === 'out-of-area') stats.droppedOutOfArea++;
      continue;
    }

    try {
      // Try to insert; if duplicate key → update expiresAt + sources
      const existing = await Job.findOne({ dedupeKey: job.dedupeKey });

      if (existing) {
        const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
        await Job.updateOne(
          { _id: existing._id },
          {
            $set: { expiresAt, fetchedAt: new Date() },
            $addToSet: { sources: job.provider },
          }
        );
        // Don't count as kept — it's a duplicate
      } else {
        const created = await Job.create(job);
        toUpsertPinecone.push({
          _id: created._id.toString(),
          title: created.title,
          description: created.description,
        });
        stats.kept++;
      }
    } catch (err) {
      // Swallow individual job errors; log but continue
      console.error(`[ingest:${name}] job insert error: ${err.message}`);
    }
  }

  // Upsert new jobs to Pinecone in one call (batched inside)
  if (toUpsertPinecone.length) {
    try {
      await upsertJobs(toUpsertPinecone);
    } catch (err) {
      console.error(`[ingest:${name}] Pinecone upsert error: ${err.message}`);
      stats.error = `Pinecone: ${err.message}`;
    }
  }

  return stats;
}

/**
 * Run the cleanup pass: delete expired Mongo jobs + their Pinecone vectors.
 * @returns {Promise<number>} Number of jobs removed
 */
async function runCleanup() {
  const expiredJobs = await Job.find({ expiresAt: { $lt: new Date() } }, '_id').lean();
  if (!expiredJobs.length) return 0;

  const ids = expiredJobs.map(j => j._id.toString());

  // Keep the Mongo jobs and their applications if vector deletion fails.
  await deleteJobs(ids);
  await Job.deleteMany({ _id: { $in: expiredJobs.map(j => j._id) } });
  await Match.deleteMany({ jobId: { $in: expiredJobs.map(j => j._id) } });
  await Application.deleteMany({ jobId: { $in: expiredJobs.map(j => j._id) } });
  return ids.length;
}

/**
 * Run a full ingest cycle. Called by the scheduler and the manual trigger.
 *
 * @returns {Promise<IngestRun>} The finished IngestRun document.
 * @throws {Error} If ALLOW_LIVE_INGEST=false or another run is already in progress.
 */
export async function runIngest() {
  if (!env.ALLOW_LIVE_INGEST) {
    throw new Error('Live ingest is disabled. Set ALLOW_LIVE_INGEST=true to enable.');
  }
  if (_running) {
    throw new Error('An ingest run is already in progress.');
  }

  _running = true;
  const runDate = todayIST();
  const run = await IngestRun.create({ runDate, startedAt: new Date() });

  try {
    const ttlDays = env.JOB_TTL_DAYS;

    const [jsearchStats, serpapiStats, theirstackStats] = await Promise.allSettled([
      runProvider('jsearch', fetchJSearch, normalizeJSearch, ttlDays),
      runProvider('serpapi', fetchSerpApi, normalizeSerpApi, ttlDays),
      runProvider('theirstack', fetchTheirStack, normalizeTheirStack, ttlDays),
    ]);

    const getStats = settled =>
      settled.status === 'fulfilled'
        ? settled.value
        : { fetched: 0, kept: 0, droppedOutOfArea: 0, error: settled.reason?.message };

    const perProvider = {
      jsearch: getStats(jsearchStats),
      serpapi: getStats(serpapiStats),
      theirstack: getStats(theirstackStats),
    };

    const newJobs =
      perProvider.jsearch.kept + perProvider.serpapi.kept + perProvider.theirstack.kept;

    const expiredRemoved = await runCleanup();
    await matchAllUsers();

    await IngestRun.updateOne(
      { _id: run._id },
      {
        $set: {
          finishedAt: new Date(),
          perProvider,
          newJobs,
          expiredRemoved,
          status: 'done',
        },
      }
    );

    return IngestRun.findById(run._id).lean();
  } catch (err) {
    await IngestRun.updateOne(
      { _id: run._id },
      { $set: { finishedAt: new Date(), status: 'failed' } }
    );
    throw err;
  } finally {
    _running = false;
  }
}

/** Exposed for testing only — reset the lock. */
export function _resetLock() {
  _running = false;
}
