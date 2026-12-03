/**
 * Phase 4 tests — Job model, normalizer, provider normalizers, dedupe, ingest orchestrator.
 *
 * Strategy:
 *  - Use MongoMemoryServer for real Mongoose integration.
 *  - Mock Pinecone service and all provider fetch functions (never call real APIs).
 *  - Use fixture data from fixtures/ directory.
 *  - Mock env.js to set ALLOW_LIVE_INGEST=true so runIngest() works in tests.
 *  - The trigger endpoint 409 test uses the lock-already-set scenario.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import supertest from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Application } from '../models/Application.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { readFileSync } from 'fs';
import { join } from 'path';

// ---------------------------------------------------------------------------
// Mock env.js so ALLOW_LIVE_INGEST=true in ALL orchestrator tests.
// (vitest.config.js injects ALLOW_LIVE_INGEST=false for safety, but env.js
//  is a singleton; we override it here before any imports that read env.)
// ---------------------------------------------------------------------------

vi.mock('../config/env.js', async () => {
  const actual = await vi.importActual('../config/env.js');
  return {
    env: {
      ...actual.env,
      ALLOW_LIVE_INGEST: true,
      JOB_TTL_DAYS: 5,
      INTERNAL_API_KEY: 'test-internal-key',
    },
  };
});

// ---------------------------------------------------------------------------
// Mock external services BEFORE importing app
// ---------------------------------------------------------------------------

vi.mock('../services/pinecone.js', () => ({
  upsertJobs: vi.fn().mockResolvedValue(undefined),
  searchJobs: vi.fn().mockResolvedValue([]),
  deleteJobs: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../services/ingest/providers/jsearch.js', async () => {
  const actual = await vi.importActual('../services/ingest/providers/jsearch.js');
  return { ...actual, fetchJSearch: vi.fn() };
});

vi.mock('../services/ingest/providers/serpapi.js', async () => {
  const actual = await vi.importActual('../services/ingest/providers/serpapi.js');
  return { ...actual, fetchSerpApi: vi.fn() };
});

vi.mock('../services/ingest/providers/theirstack.js', async () => {
  const actual = await vi.importActual('../services/ingest/providers/theirstack.js');
  return { ...actual, fetchTheirStack: vi.fn() };
});

import app from '../app.js';
import { Job, buildDedupeKey, normalizeForDedupe, isLucknowJob } from '../models/Job.js';
import { normalizeJob } from '../services/ingest/normalizer.js';
import { normalizeJSearch } from '../services/ingest/providers/jsearch.js';
import { normalizeSerpApi } from '../services/ingest/providers/serpapi.js';
import { normalizeTheirStack } from '../services/ingest/providers/theirstack.js';
import { runIngest, _resetLock } from '../services/ingest/orchestrator.js';
import { deleteJobs, upsertJobs } from '../services/pinecone.js';
import { fetchJSearch } from '../services/ingest/providers/jsearch.js';
import { fetchSerpApi } from '../services/ingest/providers/serpapi.js';
import { fetchTheirStack } from '../services/ingest/providers/theirstack.js';

// ---------------------------------------------------------------------------
// Load fixture data
// ---------------------------------------------------------------------------

const fixturesDir = join(process.cwd(), '..', 'fixtures');
const jsearchFixture = JSON.parse(readFileSync(join(fixturesDir, 'jsearch-sample.json'), 'utf8'));
const serpapiFixture = JSON.parse(readFileSync(join(fixturesDir, 'serpapi-sample.json'), 'utf8'));
const theirstackFixture = JSON.parse(readFileSync(join(fixturesDir, 'theirstack-sample.json'), 'utf8'));

// ---------------------------------------------------------------------------
// DB setup
// ---------------------------------------------------------------------------

let mongod;
const request = supertest(app);

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}, 30_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([
    Job.deleteMany({}),
    Match.deleteMany({}),
    Application.deleteMany({}),
    User.deleteMany({}),
  ]);
  _resetLock();
  vi.clearAllMocks();
  // Default: all fetchers return fixture data
  fetchJSearch.mockResolvedValue(jsearchFixture);
  fetchSerpApi.mockResolvedValue(serpapiFixture);
  fetchTheirStack.mockResolvedValue(theirstackFixture);
});

// ---------------------------------------------------------------------------
// Job model helpers
// ---------------------------------------------------------------------------

describe('Job model helpers', () => {
  it('normalizeForDedupe strips punctuation, lowercases, removes gender tags', () => {
    expect(normalizeForDedupe('TechCorp (m/f/d)')).toBe('techcorp');
    expect(normalizeForDedupe('Full-Stack Developer!')).toBe('fullstack developer');
    expect(normalizeForDedupe('  Hello   World  ')).toBe('hello world');
  });

  it('buildDedupeKey returns consistent 40-char sha1', () => {
    const k1 = buildDedupeKey('TechCorp', 'Full Stack Dev', 'Lucknow');
    const k2 = buildDedupeKey('TechCorp', 'Full Stack Dev', 'Lucknow');
    expect(k1).toBe(k2);
    expect(k1).toHaveLength(40);
  });

  it('buildDedupeKey differs for different inputs', () => {
    const k1 = buildDedupeKey('TechCorp', 'Full Stack Dev', 'Lucknow');
    const k2 = buildDedupeKey('OtherCorp', 'Full Stack Dev', 'Lucknow');
    expect(k1).not.toBe(k2);
  });

  it('isLucknowJob returns true for strings containing lucknow', () => {
    expect(isLucknowJob('Lucknow, Uttar Pradesh, India')).toBe(true);
    expect(isLucknowJob('lucknow')).toBe(true);
    expect(isLucknowJob('Mumbai, Maharashtra')).toBe(false);
    expect(isLucknowJob('')).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Provider normalizers
// ---------------------------------------------------------------------------

describe('Provider normalizers', () => {
  it('normalizeJSearch maps fixture correctly', () => {
    const raw = jsearchFixture[0]; // Lucknow job
    const result = normalizeJSearch(raw);
    expect(result.provider).toBe('jsearch');
    expect(result.providerJobId).toBe('944112763');
    expect(result.title).toBe('Full Stack Developer');
    expect(result.company).toBe('TechCorp Solutions');
    expect(result.location).toContain('Lucknow');
    expect(result.applyLink).toBeTruthy();
    expect(result.employmentType).toBe('full time');
  });

  it('normalizeSerpApi maps fixture correctly', () => {
    const raw = serpapiFixture[0]; // Lucknow job
    const result = normalizeSerpApi(raw);
    expect(result.provider).toBe('serpapi');
    expect(result.title).toBe('React Developer');
    expect(result.company).toBe('WebAgency Lucknow');
    expect(result.location).toContain('Lucknow');
    expect(result.salaryText).toBeTruthy();
  });

  it('normalizeTheirStack maps fixture correctly', () => {
    const raw = theirstackFixture[0]; // Lucknow job
    const result = normalizeTheirStack(raw);
    expect(result.provider).toBe('theirstack');
    expect(result.title).toBe('Node.js Developer');
    expect(result.company).toBe('CloudSoft Lucknow');
    expect(result.location).toContain('Lucknow');
    expect(result.postedAt).toBeInstanceOf(Date);
  });
});

// ---------------------------------------------------------------------------
// Normalizer (location filter + required fields)
// ---------------------------------------------------------------------------

describe('normalizeJob', () => {
  const baseJob = {
    provider: 'jsearch',
    providerJobId: 'test-001',
    title: 'Software Developer',
    company: 'TestCo',
    location: 'Lucknow, Uttar Pradesh, India',
    employmentType: 'Full-time',
    postedAt: new Date(),
    applyLink: 'https://example.com/apply',
    description: 'A great role',
    salaryText: '5-8 LPA',
    raw: {},
  };

  it('returns a valid job for Lucknow jobs with all required fields', () => {
    const { job, reason } = normalizeJob(baseJob);
    expect(job).not.toBeNull();
    expect(reason).toBeNull();
    expect(job.dedupeKey).toHaveLength(40);
    expect(job.expiresAt).toBeInstanceOf(Date);
  });

  it('drops jobs outside Lucknow', () => {
    const { job, reason } = normalizeJob({ ...baseJob, location: 'Mumbai, Maharashtra' });
    expect(job).toBeNull();
    expect(reason).toBe('out-of-area');
  });

  it('drops jobs missing title', () => {
    const { job } = normalizeJob({ ...baseJob, title: '' });
    expect(job).toBeNull();
  });

  it('drops jobs missing applyLink', () => {
    const { job } = normalizeJob({ ...baseJob, applyLink: '' });
    expect(job).toBeNull();
  });

  it('strips HTML from description', () => {
    const { job } = normalizeJob({
      ...baseJob,
      description: '<p>Hello <b>World</b></p>',
    });
    expect(job.description).toBe('Hello World');
  });
});

// ---------------------------------------------------------------------------
// Ingest orchestrator (mocked providers + Pinecone)
// ALLOW_LIVE_INGEST is mocked to true via vi.mock('../config/env.js') above
// ---------------------------------------------------------------------------

describe('runIngest orchestrator', () => {
  it('inserts new Lucknow jobs and skips out-of-area jobs', async () => {
    const run = await runIngest();

    expect(run.status).toBe('done');
    // Lucknow jobs: jsearch[0], serpapi[0], theirstack[0] = 3 new
    expect(run.newJobs).toBe(3);

    const dbJobs = await Job.find({}).lean();
    expect(dbJobs).toHaveLength(3);
    // All should be Lucknow
    for (const j of dbJobs) {
      expect(j.location.toLowerCase()).toContain('lucknow');
    }
  });

  it('calls upsertJobs with the new jobs', async () => {
    await runIngest();
    expect(upsertJobs).toHaveBeenCalled();
    // Total calls may be 1-3 (one per provider that had new jobs)
    const allArgs = upsertJobs.mock.calls.flat(2);
    expect(allArgs.length).toBeGreaterThan(0);
  });

  it('deduplicates — a second run with same data creates no new jobs', async () => {
    await runIngest();
    _resetLock();

    const run2 = await runIngest();
    expect(run2.newJobs).toBe(0);

    const dbJobs = await Job.find({}).lean();
    expect(dbJobs).toHaveLength(3); // still 3, no duplicates
  });

  it('records per-provider stats in IngestRun', async () => {
    const run = await runIngest();
    expect(run.perProvider.jsearch).toBeDefined();
    expect(run.perProvider.serpapi).toBeDefined();
    expect(run.perProvider.theirstack).toBeDefined();
    expect(run.perProvider.jsearch.fetched).toBe(2); // 2 fixture records
  });

  it('records provider error when fetch throws', async () => {
    fetchJSearch.mockRejectedValue(new Error('Network error'));

    const run = await runIngest();
    expect(run.perProvider.jsearch.error).toContain('Network error');
    // Other providers still worked
    expect(run.perProvider.serpapi.kept).toBeGreaterThanOrEqual(0);
  });

  it('prevents concurrent runs (lock)', async () => {
    // Simulate lock already set by running without resetting
    const p1 = runIngest();
    // Immediately try another run
    await expect(runIngest()).rejects.toThrow('already in progress');
    await p1; // let first finish
  });

  it('removes expired jobs, matches, and applications after deleting their vectors', async () => {
    const user = await User.create({ email: 'expired@example.com', onboardingStatus: 'new' });
    const expiredJob = await Job.create({
      provider: 'jsearch',
      providerJobId: 'expired-job',
      sources: ['jsearch'],
      dedupeKey: buildDedupeKey('Expired Co', 'Engineer', 'Lucknow'),
      title: 'Engineer',
      company: 'Expired Co',
      applyLink: 'https://example.com/apply',
      expiresAt: new Date(Date.now() - 60_000),
    });
    await Match.create({ userId: user._id, jobId: expiredJob._id, matchPercent: 70 });
    await Application.create({ userId: user._id, jobId: expiredJob._id });

    await runIngest();

    expect(deleteJobs).toHaveBeenCalledWith([expiredJob.id]);
    expect(await Job.exists({ _id: expiredJob._id })).toBeNull();
    expect(await Match.exists({ jobId: expiredJob._id })).toBeNull();
    expect(await Application.exists({ jobId: expiredJob._id })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// POST /api/ingest/trigger — internal key guard
// ---------------------------------------------------------------------------

describe('POST /api/ingest/trigger', () => {
  it('returns 401 without internal key', async () => {
    const res = await request.post('/api/ingest/trigger');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 with wrong key', async () => {
    const res = await request
      .post('/api/ingest/trigger')
      .set('x-internal-key', 'wrong-key');
    expect(res.status).toBe(401);
  });

  it('returns 409 when ingest lock is already held', async () => {
    // Start a run that holds the lock (don't await yet)
    // Then immediately fire the trigger endpoint — it should get 409
    // We mock fetchJSearch to hang so the first run stays in progress
    let resolveHang;
    fetchJSearch.mockImplementationOnce(
      () => new Promise(resolve => { resolveHang = resolve; })
    );

    const hangingRun = runIngest(); // holds lock
    // Give the run a tick to set the lock
    await new Promise(r => setTimeout(r, 10));

    const res = await request
      .post('/api/ingest/trigger')
      .set('x-internal-key', 'test-internal-key');

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INGEST_CONFLICT');

    // Resolve hang and cleanup
    resolveHang([]);
    await hangingRun;
  });
});
