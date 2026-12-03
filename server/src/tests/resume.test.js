/**
 * Phase 3 tests — Resume model, resumeQuery builder, resume routes.
 *
 * Strategy:
 *  - Use MongoMemoryServer for real Mongoose integration.
 *  - Mock LLM services and PDFLoader at the module boundary (vi.mock).
 *  - Never call real LLMs or parse real PDFs in tests.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import supertest from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// ---------------------------------------------------------------------------
// Mock LLM and PDF extractor BEFORE importing app
// ---------------------------------------------------------------------------

vi.mock('../services/resumeParser.js', () => ({
  parseResumePdf: vi.fn(),
  extractTextFromPdf: vi.fn(),
}));

vi.mock('../services/llm/index.js', () => ({
  generateJson: vi.fn(),
}));

vi.mock('../services/matching.js', () => ({
  queueMatching: vi.fn().mockResolvedValue({ matches: 0 }),
  matchAllUsers: vi.fn().mockResolvedValue(undefined),
  listUserMatches: vi.fn(),
  getUserJob: vi.fn(),
}));

import app from '../app.js';
import { User } from '../models/User.js';
import { Resume } from '../models/Resume.js';
import { parseResumePdf } from '../services/resumeParser.js';
import { buildResumeQuery } from '../services/resumeQuery.js';
import { RESUME_QUERY_MAX_CHARS } from '../config/constants.js';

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
  await User.deleteMany({});
  await Resume.deleteMany({});
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function registerAndLogin() {
  const res = await request
    .post('/api/auth/register')
    .send({ name: 'Resume User', email: 'resume@example.com', password: 'password123' });
  const cookie = res.headers['set-cookie'][0];
  return { cookie, userId: res.body.data.user.id };
}

/** Minimal valid resume body for PUT /api/resume */
const validResumeBody = {
  source: 'manual',
  parsedData: {
    personalInfo: {
      fullName: 'Rahul Singh',
      email: 'rahul@example.com',
      phone: '9876543210',
    },
    skills: {
      technical: ['JavaScript', 'Python'],
      toolsAndTechnologies: ['React', 'Node.js'],
      softSkills: [],
      languages: ['English'],
    },
    education: [
      {
        institution: 'IIT Lucknow',
        degree: 'B.Tech',
        fieldOfStudy: 'Computer Science',
        startDate: '08/2019',
        endDate: '05/2023',
      },
    ],
    experience: [],
    projects: [],
    certifications: [],
    professionalSummary: 'Full-stack developer with 2 years experience.',
  },
};

// ---------------------------------------------------------------------------
// resumeQuery builder
// ---------------------------------------------------------------------------

describe('buildResumeQuery', () => {
  it('builds a query string with all sections', () => {
    const parsedData = {
      personalInfo: { title: 'Full Stack Developer' },
      professionalSummary: 'Experienced developer.',
      skills: { technical: ['JavaScript'], toolsAndTechnologies: ['React'], softSkills: [], languages: [] },
      experience: [{ company: 'TechCorp', role: 'SDE', description: 'Built APIs.' }],
      projects: [{ name: 'JobKhoj', technologies: ['Node.js', 'MongoDB'], link: '' }],
      education: [{ degree: 'B.Tech', fieldOfStudy: 'CSE', institution: 'IIT' }],
    };

    const query = buildResumeQuery(parsedData);
    expect(query).toContain('Title: Full Stack Developer');
    expect(query).toContain('Skills: JavaScript, React');
    expect(query).toContain('Summary: Experienced developer.');
    expect(query).toContain('Experience:');
    expect(query).toContain('Projects:');
    expect(query).toContain('Education:');
  });

  it('caps the query at RESUME_QUERY_MAX_CHARS', () => {
    const longSummary = 'A'.repeat(5000);
    const parsedData = {
      professionalSummary: longSummary,
      skills: { technical: ['JS'], toolsAndTechnologies: [], softSkills: [], languages: [] },
      experience: [],
      projects: [],
      education: [],
    };

    const query = buildResumeQuery(parsedData);
    expect(query.length).toBeLessThanOrEqual(RESUME_QUERY_MAX_CHARS);
  });

  it('strips email and phone from query', () => {
    const parsedData = {
      professionalSummary: 'Contact me at dev@example.com or +91 9876543210.',
      skills: { technical: [], toolsAndTechnologies: [], softSkills: [], languages: [] },
      experience: [],
      projects: [],
      education: [],
    };

    const query = buildResumeQuery(parsedData);
    expect(query).not.toContain('dev@example.com');
    expect(query).not.toContain('9876543210');
  });

  it('returns empty string when parsedData is empty', () => {
    const query = buildResumeQuery({});
    expect(query).toBe('');
  });
});

// ---------------------------------------------------------------------------
// Resume model — normalization
// ---------------------------------------------------------------------------

describe('Resume model normalization', () => {
  let userId;

  beforeEach(async () => {
    const user = await User.create({
      email: 'norm@example.com',
      name: 'Norm User',
      passwordHash: await User.hashPassword('password123'),
    });
    userId = user._id;
  });

  it('normalizes a 10-digit phone to +91XXXXXXXXXX', async () => {
    const resume = new Resume({
      userId,
      source: 'manual',
      parsedData: {
        personalInfo: { phone: '9876543210' },
        skills: { technical: ['JS'], toolsAndTechnologies: [], softSkills: [], languages: [] },
        education: [{ institution: 'IIT' }],
      },
    });
    await resume.save();
    expect(resume.parsedData.personalInfo.phone).toBe('+919876543210');
  });

  it('deduplicates skills case-insensitively across lists', async () => {
    const resume = new Resume({
      userId,
      source: 'manual',
      parsedData: {
        personalInfo: { phone: '9876543210' },
        skills: {
          technical: ['JavaScript', 'javascript', 'JAVASCRIPT'],
          toolsAndTechnologies: ['React', 'react'],
          softSkills: [],
          languages: [],
        },
        education: [{ institution: 'IIT' }],
      },
    });
    await resume.save();

    const tech = resume.parsedData.skills.technical;
    const tools = resume.parsedData.skills.toolsAndTechnologies;
    // Should have only 1 JS variant and 1 React variant total
    expect(tech.length).toBe(1);
    expect(tools.length).toBe(1);
    // No cross-list duplicates
    const allSkills = [...tech, ...tools].map(s => s.toLowerCase());
    expect(new Set(allSkills).size).toBe(allSkills.length);
  });

  it('caps resumeQuery at RESUME_QUERY_MAX_CHARS on save', async () => {
    const resume = new Resume({
      userId,
      source: 'manual',
      resumeQuery: 'X'.repeat(RESUME_QUERY_MAX_CHARS + 500),
      parsedData: {
        personalInfo: { phone: '9876543210' },
        skills: { technical: ['JS'], toolsAndTechnologies: [], softSkills: [], languages: [] },
        education: [{ institution: 'IIT' }],
      },
    });
    await resume.save();
    expect(resume.resumeQuery.length).toBeLessThanOrEqual(RESUME_QUERY_MAX_CHARS);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/resume — save / validation
// ---------------------------------------------------------------------------

describe('PUT /api/resume', () => {
  it('saves a resume and sets onboardingStatus=complete, matchStatus=pending', async () => {
    const { cookie, userId } = await registerAndLogin();

    const res = await request
      .put('/api/resume')
      .set('Cookie', cookie)
      .send(validResumeBody);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.resume).toBeDefined();

    const user = await User.findById(userId);
    expect(user.onboardingStatus).toBe('complete');
    expect(user.matchStatus).toBe('pending');
  });

  it('returns 400 when fullName is missing', async () => {
    const { cookie } = await registerAndLogin();
    const body = JSON.parse(JSON.stringify(validResumeBody));
    delete body.parsedData.personalInfo.fullName;

    const res = await request.put('/api/resume').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 when email is invalid', async () => {
    const { cookie } = await registerAndLogin();
    const body = JSON.parse(JSON.stringify(validResumeBody));
    body.parsedData.personalInfo.email = 'not-an-email';

    const res = await request.put('/api/resume').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
  });

  it('returns 400 when education is empty', async () => {
    const { cookie } = await registerAndLogin();
    const body = JSON.parse(JSON.stringify(validResumeBody));
    body.parsedData.education = [];

    const res = await request.put('/api/resume').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.some(d => d.path.includes('education'))).toBe(true);
  });

  it('returns 400 when no technical skills provided', async () => {
    const { cookie } = await registerAndLogin();
    const body = JSON.parse(JSON.stringify(validResumeBody));
    body.parsedData.skills.technical = [];
    body.parsedData.skills.toolsAndTechnologies = [];

    const res = await request.put('/api/resume').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
  });

  it('returns 401 without a cookie', async () => {
    const res = await request.put('/api/resume').send(validResumeBody);
    expect(res.status).toBe(401);
  });

  it('upserts — a second PUT overwrites the first', async () => {
    const { cookie } = await registerAndLogin();

    await request.put('/api/resume').set('Cookie', cookie).send(validResumeBody);

    const updated = JSON.parse(JSON.stringify(validResumeBody));
    updated.parsedData.personalInfo.fullName = 'Updated Name';
    const res2 = await request.put('/api/resume').set('Cookie', cookie).send(updated);

    expect(res2.status).toBe(200);
    expect(res2.body.data.resume.parsedData.personalInfo.fullName).toBe('Updated Name');

    // Only one resume doc for this user
    const count = await Resume.countDocuments();
    expect(count).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// GET /api/resume
// ---------------------------------------------------------------------------

describe('GET /api/resume', () => {
  it('returns 404 when no resume exists', async () => {
    const { cookie } = await registerAndLogin();
    const res = await request.get('/api/resume').set('Cookie', cookie);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('RESUME_NOT_FOUND');
  });

  it('returns the saved resume', async () => {
    const { cookie } = await registerAndLogin();
    await request.put('/api/resume').set('Cookie', cookie).send(validResumeBody);

    const res = await request.get('/api/resume').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.resume.parsedData.personalInfo.fullName).toBe('Rahul Singh');
  });

  it('returns 401 without a cookie', async () => {
    const res = await request.get('/api/resume');
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// POST /api/resume/parse — mocked LLM + PDF extraction
// ---------------------------------------------------------------------------

describe('POST /api/resume/parse', () => {
  it('returns a parsed draft on success', async () => {
    const { cookie } = await registerAndLogin();

    parseResumePdf.mockResolvedValue({
      parsedData: {
        personalInfo: { fullName: 'Mock User', email: 'mock@example.com', phone: '9876543210' },
        skills: { technical: ['Python'], toolsAndTechnologies: [], softSkills: [], languages: [] },
        education: [{ institution: 'Mock Uni' }],
        experience: [],
        projects: [],
        certifications: [],
        professionalSummary: '',
      },
      rawTextSnippet: 'Mock resume text',
      provider: 'groq',
      pageCount: 1,
    });

    // Create a minimal fake PDF buffer (magic bytes only — multer validates mime via field)
    const fakePdf = Buffer.from('%PDF-1.4 fake content');

    const res = await request
      .post('/api/resume/parse')
      .set('Cookie', cookie)
      .attach('resume', fakePdf, { filename: 'test.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(200);
    expect(res.body.data.parsedData.personalInfo.fullName).toBe('Mock User');
    expect(res.body.data.aiProvider).toBe('groq');
  });

  it('returns 422 PARSE_FAILED when PDF extraction fails', async () => {
    const { cookie } = await registerAndLogin();

    const err = new Error('extraction failed');
    err.code = 'PARSE_FAILED';
    parseResumePdf.mockRejectedValue(err);

    const fakePdf = Buffer.from('%PDF-1.4 broken');

    const res = await request
      .post('/api/resume/parse')
      .set('Cookie', cookie)
      .attach('resume', fakePdf, { filename: 'broken.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PARSE_FAILED');
  });

  it('returns 400 when no file is attached', async () => {
    const { cookie } = await registerAndLogin();

    const res = await request
      .post('/api/resume/parse')
      .set('Cookie', cookie);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });

  it('returns 401 without a cookie', async () => {
    const fakePdf = Buffer.from('%PDF-1.4 test');
    const res = await request
      .post('/api/resume/parse')
      .attach('resume', fakePdf, { filename: 'test.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(401);
  });
});
