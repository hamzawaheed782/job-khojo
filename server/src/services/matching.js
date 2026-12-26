import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { Match } from '../models/Match.js';
import { Resume } from '../models/Resume.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { JOB_DESC_BATCH_SIZE, JOB_DESC_MAX_CHARS_FOR_LLM } from '../config/constants.js';
import { searchJobs } from './pinecone.js';
import { generateJson } from './llm/index.js';

const scoreSchema = z.object({
  results: z.array(
    z.object({
      jobId: z.string(),
      matchPercent: z.number().int().min(0).max(100),
      matchedSkills: z.array(z.string()).max(8),
      missingSkills: z.array(z.string()).max(5),
      reason: z.string().max(300),
    })
  ),
});

const descriptionSchema = z.object({
  results: z.array(
    z.object({
      jobId: z.string(),
      description: z.string().min(1).max(4000),
    })
  ),
});

const matchingQueue = new Map();
const matchingAgain = new Set();
const descriptionLocks = new Map();
const scoreSystemPrompt = readPromptSection('match_score.md');
const descriptionSystemPrompt = readPromptSection('job_description.md');

function readPromptSection(filename) {
  const prompt = readFileSync(new URL(`../../../prompts/${filename}`, import.meta.url), 'utf8');
  const lines = prompt.split(/\r?\n/);
  const systemStart = lines.indexOf('## System');
  if (systemStart < 0) throw new Error(`Missing system prompt section in ${filename}`);
  const userStart = lines.indexOf('## User', systemStart + 1);
  const section = lines
    .slice(systemStart + 1, userStart < 0 ? lines.length : userStart)
    .join('\n')
    .trim();
  if (!section) throw new Error(`Missing system prompt section in ${filename}`);
  return section;
}

function escapePromptData(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildScoringPrompt(resumeQuery, jobs) {
  const candidate = escapePromptData(resumeQuery);
  const jobBlocks = jobs
    .map(
      job =>
        `<job id="${escapePromptData(job.id)}" similarity="${job.similarityScore}">\n` +
        `Title: ${escapePromptData(job.title)}\n` +
        `Company: ${escapePromptData(job.company)}\n` +
        `${escapePromptData(job.description.slice(0, JOB_DESC_MAX_CHARS_FOR_LLM))}\n</job>`
    )
    .join('\n');

  return `<candidate>\n${candidate}\n</candidate>\n\nJobs:\n${jobBlocks}\n\n` +
    'Return JSON: {"results":[{"jobId":"","matchPercent":0,"matchedSkills":[],"missingSkills":[],"reason":""}]}';
}

function buildDescriptionPrompt(jobs) {
  const jobBlocks = jobs
    .map(
      job =>
        `<job id="${escapePromptData(job._id)}">\n` +
        `Title: ${escapePromptData(job.title)}\n` +
        `Company: ${escapePromptData(job.company)}\n` +
        `${escapePromptData(job.description.slice(0, JOB_DESC_MAX_CHARS_FOR_LLM))}\n</job>`
    )
    .join('\n');

  return `${jobBlocks}\n\nReturn JSON: {"results":[{"jobId":"","description":""}]}`;
}

async function cacheDescriptions(jobs) {
  console.log('[matching:descriptions] caching started', { jobsConsidered: jobs.length });
  const claimed = [];
  const waiting = [];
  for (const job of jobs.filter(candidate => !candidate.aiDescription)) {
    const id = job._id.toString();
    const existing = descriptionLocks.get(id);
    if (existing) {
      waiting.push(existing);
      continue;
    }

    let resolve;
    let reject;
    const promise = new Promise((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });
    promise.catch(() => {});
    descriptionLocks.set(id, promise);
    claimed.push({ job, id, promise, resolve, reject });
  }

  console.log('[matching:descriptions] jobs claimed for generation', {
    claimed: claimed.length,
    waiting: waiting.length,
  });

  try {
    for (let index = 0; index < claimed.length; index += JOB_DESC_BATCH_SIZE) {
      const batch = claimed.slice(index, index + JOB_DESC_BATCH_SIZE);
      const batchJobs = batch.map(item => item.job);
      console.log('[matching:descriptions] LLM batch started', { batchSize: batchJobs.length });
      const { data } = await generateJson({
        systemPrompt: descriptionSystemPrompt,
        userPrompt: buildDescriptionPrompt(batchJobs),
        schema: descriptionSchema,
        task: 'job_description',
      });
      console.log('[matching:descriptions] LLM batch completed', { batchSize: batchJobs.length });

      const knownIds = new Set(batch.map(item => item.id));
      const descriptions = new Map(
        data.results
          .filter(result => knownIds.has(result.jobId))
          .map(result => [result.jobId, result.description])
      );
      if (batch.some(item => !descriptions.has(item.id))) {
        throw new Error('Job description response omitted a requested job');
      }
      await Promise.all(
        batch.map(item =>
          Job.updateOne(
            { _id: item.job._id, aiDescription: null },
            { $set: { aiDescription: descriptions.get(item.id) } }
          )
        )
      );
      console.log('[matching:descriptions] MongoDB description update completed', {
        batchSize: batch.length,
      });
    }

    claimed.forEach(item => item.resolve());
    await Promise.all(waiting);
    console.log('[matching:descriptions] caching completed');
  } catch (error) {
    console.log('[matching:descriptions] caching failed', {
      errorName: error?.name,
      errorCode: error?.code ?? null,
    });
    claimed.forEach(item => item.reject(error));
    throw error;
  } finally {
    claimed.forEach(item => {
      if (descriptionLocks.get(item.id) === item.promise) descriptionLocks.delete(item.id);
    });
  }
}

async function performMatching(userId) {
  console.log('[matching] run started');
  await User.findByIdAndUpdate(userId, { matchStatus: 'pending' });
  const resume = await Resume.findOne({ userId }).lean();
  if (!resume) {
    console.log('[matching] no resume found; existing matches cleared');
    await Match.deleteMany({ userId });
    await User.findByIdAndUpdate(userId, { matchStatus: 'ready', lastMatchedAt: new Date() });
    return { matches: 0 };
  }

  console.log('[matching] Pinecone job search started');
  const hits = await searchJobs(resume.resumeQuery, env.MATCH_TOP_K);
  console.log('[matching] Pinecone job search completed', { hits: hits.length });
  const hitById = new Map(hits.map(hit => [hit.id, hit.score]));
  const jobs = await Job.find({ _id: { $in: hits.map(hit => hit.id) } }).lean();
  console.log('[matching] live job details fetched', { count: jobs.length });
  if (!jobs.length) {
    console.log('[matching] no live jobs for the search hits; matches cleared');
    await Match.deleteMany({ userId });
    await User.findByIdAndUpdate(userId, { matchStatus: 'ready', lastMatchedAt: new Date() });
    return { matches: 0 };
  }

  const candidates = jobs.map(job => ({
    ...job,
    id: job._id.toString(),
    similarityScore: hitById.get(job._id.toString()) ?? 0,
  }));
  console.log('[matching] LLM scoring started', { candidates: candidates.length });
  const { data, provider } = await generateJson({
    systemPrompt: scoreSystemPrompt,
    userPrompt: buildScoringPrompt(resume.resumeQuery, candidates),
    schema: scoreSchema,
    task: 'match_score',
  });
  console.log('[matching] LLM scoring completed', {
    provider,
    scored: data.results?.length ?? 0,
  });

  const candidatesById = new Map(candidates.map(job => [job.id, job]));
  const resultsById = new Map(
    data.results
      .filter(result => candidatesById.has(result.jobId))
      .map(result => [result.jobId, result])
  );
  const matches = [];

  for (const [jobId, result] of resultsById) {
    if (result.matchPercent < env.MATCH_MIN_PERCENT) continue;
    const job = candidatesById.get(jobId);
    matches.push({
      userId,
      jobId: job._id,
      similarityScore: job.similarityScore,
      matchPercent: result.matchPercent,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills,
      reason: result.reason,
      llmProvider: provider,
      computedAt: new Date(),
    });
  }

  console.log('[matching] threshold filter applied', {
    kept: matches.length,
    minPercent: env.MATCH_MIN_PERCENT,
  });

  const matchedJobs = matches.map(match => candidatesById.get(match.jobId.toString()));
  await cacheDescriptions(matchedJobs);

  await Match.deleteMany({ userId });
  if (matches.length) await Match.insertMany(matches);
  console.log('[matching] matches persisted', { count: matches.length });
  await User.findByIdAndUpdate(userId, { matchStatus: 'ready', lastMatchedAt: new Date() });
  console.log('[matching] run completed', { matches: matches.length });
  return { matches: matches.length };
}

export function queueMatching(userId) {
  const key = userId.toString();
  if (matchingQueue.has(key)) {
    console.log('[matching] run already queued; marked to run again after the current one');
    matchingAgain.add(key);
    return matchingQueue.get(key);
  }

  console.log('[matching] run queued');

  const promise = (async () => {
    let result;
    do {
      matchingAgain.delete(key);
      result = await performMatching(key);
    } while (matchingAgain.has(key));
    return result;
  })()
    .catch(async error => {
      console.error(`[matching] User matching failed: ${error.message}`);
      try {
        await User.findByIdAndUpdate(key, { matchStatus: 'failed' });
      } catch (statusError) {
        console.error(`[matching] Could not update matching status: ${statusError.message}`);
      }
      return { matches: 0, failed: true };
    })
    .finally(() => {
      matchingQueue.delete(key);
      matchingAgain.delete(key);
    });

  matchingQueue.set(key, promise);
  return promise;
}

export async function matchAllUsers() {
  const users = await User.find({ onboardingStatus: 'complete' }, '_id').lean();
  console.log('[matching] matching all users started', { userCount: users.length });
  let next = 0;
  const workers = Array.from({ length: Math.min(2, users.length) }, async () => {
    while (next < users.length) {
      const user = users[next];
      next += 1;
      await queueMatching(user._id);
    }
  });
  await Promise.all(workers);
  console.log('[matching] matching all users completed');
}

export async function listUserMatches(userId, filter) {
  console.log('[matching:list] loading matches', { filter });
  const user = await User.findById(userId, 'matchStatus').lean();
  if (!user) {
    console.log('[matching:list] user record not found');
    return null;
  }

  const matches = await Match.find({ userId })
    .sort({ matchPercent: -1, computedAt: -1 })
    .populate({ path: 'jobId', select: 'title company location expiresAt' })
    .lean();
  console.log('[matching:list] stored matches loaded', { count: matches.length });
  const liveMatches = matches.filter(match => match.jobId && match.jobId.expiresAt > new Date());
  console.log('[matching:list] live jobs selected', { count: liveMatches.length });
  const applications = await Application.find(
    { userId, jobId: { $in: liveMatches.map(match => match.jobId._id) } },
    'jobId'
  ).lean();
  const appliedIds = new Set(applications.map(application => application.jobId.toString()));
  const filtered = liveMatches
    .map(match => ({
      jobId: match.jobId._id.toString(),
      title: match.jobId.title,
      company: match.jobId.company,
      location: match.jobId.location,
      matchPercent: match.matchPercent,
      applied: appliedIds.has(match.jobId._id.toString()),
    }))
    .filter(match => filter === 'all' || (filter === 'applied' ? match.applied : !match.applied));

  console.log('[matching:list] response prepared', {
    status: user.matchStatus,
    filter,
    liveCount: liveMatches.length,
    visibleCount: filtered.length,
  });
  return { status: user.matchStatus, matches: filtered };
}

export async function getUserJob(userId, jobId) {
  const match = await Match.findOne({ userId, jobId }).lean();
  if (!match) return null;

  const job = await Job.findOne({ _id: jobId, expiresAt: { $gt: new Date() } }).lean();
  if (!job) return null;
  const application = await Application.findOne({ userId, jobId }).lean();

  return {
    jobId: job._id.toString(),
    title: job.title,
    company: job.company,
    location: job.location,
    postedAt: job.postedAt,
    employmentType: job.employmentType,
    applyLink: job.applyLink,
    aiDescription: job.aiDescription,
    matchPercent: match.matchPercent,
    matchedSkills: match.matchedSkills,
    missingSkills: match.missingSkills,
    reason: match.reason,
    applied: Boolean(application),
  };
}
