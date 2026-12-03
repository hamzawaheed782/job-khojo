import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

vi.mock('../services/pinecone.js', () => ({
  searchJobs: vi.fn(),
  upsertJobs: vi.fn(),
  deleteJobs: vi.fn(),
}));

vi.mock('../services/llm/index.js', () => ({
  generateJson: vi.fn(),
}));

import { Application } from '../models/Application.js';
import { Job, buildDedupeKey } from '../models/Job.js';
import { Match } from '../models/Match.js';
import { Resume } from '../models/Resume.js';
import { User } from '../models/User.js';
import { searchJobs } from '../services/pinecone.js';
import { generateJson } from '../services/llm/index.js';
import { queueMatching } from '../services/matching.js';

let mongod;
let user;
let job;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  await Promise.all([
    Application.deleteMany({}),
    Match.deleteMany({}),
    Resume.deleteMany({}),
    Job.deleteMany({}),
    User.deleteMany({}),
  ]);
  vi.clearAllMocks();

  user = await User.create({
    email: 'matching@example.com',
    name: 'Matching User',
    onboardingStatus: 'complete',
    matchStatus: 'pending',
  });
  await Resume.create({
    userId: user._id,
    source: 'manual',
    resumeQuery: 'Title: Frontend Developer | Skills: React, JavaScript',
  });
  job = await Job.create({
    provider: 'jsearch',
    providerJobId: 'matching-job-1',
    dedupeKey: buildDedupeKey('Matching Co', 'Frontend Developer', 'Lucknow'),
    title: 'Frontend Developer',
    company: 'Matching Co',
    location: 'Lucknow',
    applyLink: 'https://example.com/apply',
    description: 'Build products with React and JavaScript.',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
  searchJobs.mockResolvedValue([{ id: job.id, score: 0.74 }]);
  generateJson.mockImplementation(({ task }) =>
    task === 'match_score'
      ? {
          data: {
            results: [{
              jobId: job.id,
              matchPercent: 82,
              matchedSkills: ['React', 'JavaScript'],
              missingSkills: ['GraphQL'],
              reason: 'The candidate’s frontend skills fit this role.',
            }],
          },
          provider: 'groq',
        }
      : { data: { results: [{ jobId: job.id, description: 'Build and maintain product interfaces.' }] }, provider: 'groq' }
  );
});

describe('matching service', () => {
  it('stores only matches above the configured floor and caches job descriptions', async () => {
    await queueMatching(user.id);

    const matches = await Match.find({ userId: user.id }).lean();
    const savedJob = await Job.findById(job.id).lean();
    const updatedUser = await User.findById(user.id).lean();

    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({
      matchPercent: 82,
      similarityScore: 0.74,
      matchedSkills: ['React', 'JavaScript'],
      llmProvider: 'groq',
    });
    expect(savedJob.aiDescription).toBe('Build and maintain product interfaces.');
    expect(updatedUser.matchStatus).toBe('ready');
    expect(generateJson).toHaveBeenCalledTimes(2);
  });

  it('keeps existing matches when semantic search fails and marks matching failed', async () => {
    await Match.create({ userId: user.id, jobId: job.id, matchPercent: 66 });
    searchJobs.mockRejectedValueOnce(new Error('Pinecone unavailable'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    await queueMatching(user.id);

    expect(await Match.countDocuments({ userId: user.id })).toBe(1);
    expect((await User.findById(user.id)).matchStatus).toBe('failed');
    log.mockRestore();
  });

  it('generates a shared job description only once for concurrent user matches', async () => {
    const secondUser = await User.create({
      email: 'matching-second@example.com',
      name: 'Second User',
      onboardingStatus: 'complete',
      matchStatus: 'pending',
    });
    await Resume.create({ userId: secondUser._id, source: 'manual', resumeQuery: 'React developer' });
    generateJson.mockImplementation(async ({ task }) => {
      if (task === 'match_score') {
        return {
          data: {
            results: [{
              jobId: job.id,
              matchPercent: 70,
              matchedSkills: ['React'],
              missingSkills: [],
              reason: 'Relevant experience.',
            }],
          },
          provider: 'groq',
        };
      }
      await new Promise(resolve => setTimeout(resolve, 20));
      return {
        data: { results: [{ jobId: job.id, description: 'Shared cached description.' }] },
        provider: 'groq',
      };
    });

    await Promise.all([queueMatching(user.id), queueMatching(secondUser.id)]);

    expect(generateJson.mock.calls.filter(([options]) => options.task === 'job_description')).toHaveLength(1);
    expect((await Job.findById(job.id)).aiDescription).toBe('Shared cached description.');
  });
});
