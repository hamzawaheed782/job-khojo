import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import supertest from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { Match } from '../models/Match.js';
import { Resume } from '../models/Resume.js';
import { User } from '../models/User.js';
import { buildDedupeKey } from '../models/Job.js';

let mongod;
const request = supertest(app);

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
});

async function createAccount() {
  const response = await request
    .post('/api/auth/register')
    .send({ name: 'Account User', email: 'account@example.com', password: 'password123' });
  return { cookie: response.headers['set-cookie'][0], userId: response.body.data.user.id };
}

async function createMatchedJob(userId) {
  const job = await Job.create({
    provider: 'jsearch',
    providerJobId: 'account-job-1',
    sources: ['jsearch'],
    dedupeKey: buildDedupeKey('Example Co', 'Frontend Developer', 'Lucknow'),
    title: 'Frontend Developer',
    company: 'Example Co',
    location: 'Lucknow, Uttar Pradesh',
    applyLink: 'https://example.com/apply',
    description: 'Build accessible web interfaces.',
    aiDescription: 'Build web interfaces with the product team.',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
  await Match.create({
    userId,
    jobId: job._id,
    matchPercent: 82,
    similarityScore: 0.78,
    matchedSkills: ['React'],
    missingSkills: ['GraphQL'],
    reason: 'Strong frontend skills match the role.',
  });
  return job;
}

describe('application routes', () => {
  it('marks a matched job applied idempotently and supports unmarking', async () => {
    const { cookie, userId } = await createAccount();
    const job = await createMatchedJob(userId);

    const [first, second] = await Promise.all([
      request.put(`/api/applications/${job.id}`).set('Cookie', cookie).send({}),
      request.put(`/api/applications/${job.id}`).set('Cookie', cookie).send({}),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await Application.countDocuments({ userId })).toBe(1);

    const unmarked = await request.delete(`/api/applications/${job.id}`).set('Cookie', cookie);
    expect(unmarked.body.data.applied).toBe(false);
    expect(await Application.countDocuments({ userId })).toBe(0);
  });

  it('does not allow applying to a job that is not one of the user’s matches', async () => {
    const { cookie } = await createAccount();
    const job = await Job.create({
      provider: 'jsearch',
      providerJobId: 'unmatched-job',
      dedupeKey: buildDedupeKey('Other Co', 'Developer', 'Lucknow'),
      title: 'Developer',
      company: 'Other Co',
      applyLink: 'https://example.com/apply',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const response = await request.put(`/api/applications/${job.id}`).set('Cookie', cookie).send({});
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('JOB_NOT_FOUND');
  });

  it('lists applied jobs and filters matches by applied state', async () => {
    const { cookie, userId } = await createAccount();
    const job = await createMatchedJob(userId);
    await Application.create({ userId, jobId: job._id });

    const applied = await request.get('/api/jobs/matches?filter=applied').set('Cookie', cookie);
    const remaining = await request.get('/api/jobs/matches?filter=remaining').set('Cookie', cookie);
    const applications = await request.get('/api/applications').set('Cookie', cookie);

    expect(applied.body.data.matches).toHaveLength(1);
    expect(applied.body.data.matches[0].applied).toBe(true);
    expect(remaining.body.data.matches).toHaveLength(0);
    expect(applications.body.data.applications[0]).toMatchObject({
      jobId: job.id,
      title: 'Frontend Developer',
      company: 'Example Co',
    });
  });
});

describe('account routes', () => {
  it('exports account data without authentication credentials', async () => {
    const { cookie, userId } = await createAccount();
    const job = await createMatchedJob(userId);
    await Application.create({ userId, jobId: job._id });

    const response = await request.get('/api/account/export').set('Cookie', cookie);
    const exported = JSON.parse(response.text);

    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('jobkhojo-data.json');
    expect(exported.user.email).toBe('account@example.com');
    expect(exported.user).not.toHaveProperty('passwordHash');
    expect(exported.user).not.toHaveProperty('googleId');
    expect(exported.applications[0].job).toEqual({ title: 'Frontend Developer', company: 'Example Co' });
  });

  it('requires explicit confirmation and cascades account deletion', async () => {
    const { cookie, userId } = await createAccount();
    const job = await createMatchedJob(userId);
    await Resume.create({ userId, source: 'manual' });
    await Application.create({ userId, jobId: job._id });

    const rejected = await request.delete('/api/account').set('Cookie', cookie).send({ confirm: false });
    expect(rejected.status).toBe(400);

    const response = await request.delete('/api/account').set('Cookie', cookie).send({ confirm: true });
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
    expect(await User.countDocuments({ _id: userId })).toBe(0);
    expect(await Resume.countDocuments({ userId })).toBe(0);
    expect(await Match.countDocuments({ userId })).toBe(0);
    expect(await Application.countDocuments({ userId })).toBe(0);
  });
});
