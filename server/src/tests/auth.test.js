import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import supertest from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import { User } from '../models/User.js';

let mongod;
const request = supertest(app);

// MongoMemoryServer downloads ~600 MB on first run; allow extra time.
beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

beforeEach(async () => {
  // Clear users between tests for isolation
  await User.deleteMany({});
});

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------

describe('POST /api/auth/register', () => {
  const validUser = { name: 'Test User', email: 'test@example.com', password: 'password123' };

  it('creates a new user and returns 201 with a cookie', async () => {
    const res = await request.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(validUser.email);
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
    // Cookie should be set
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'][0]).toMatch(/token=/);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  it('normalises email to lowercase', async () => {
    const res = await request
      .post('/api/auth/register')
      .send({ ...validUser, email: 'TEST@EXAMPLE.COM' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('test@example.com');
  });

  it('returns 409 when email is already registered', async () => {
    await request.post('/api/auth/register').send(validUser);
    const res = await request.post('/api/auth/register').send(validUser);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('returns 400 for missing name', async () => {
    const res = await request
      .post('/api/auth/register')
      .send({ email: validUser.email, password: validUser.password });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some(d => d.path === 'name')).toBe(true);
  });

  it('returns 400 for password shorter than 8 chars', async () => {
    const res = await request
      .post('/api/auth/register')
      .send({ ...validUser, password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error.details.some(d => d.path === 'password')).toBe(true);
  });

  it('returns 400 for invalid email format', async () => {
    const res = await request
      .post('/api/auth/register')
      .send({ ...validUser, email: 'not-an-email' });

    expect(res.status).toBe(400);
  });

  it('never stores the plain-text password in the DB', async () => {
    await request.post('/api/auth/register').send(validUser);
    const user = await User.findOne({ email: validUser.email });
    expect(user.passwordHash).not.toBe(validUser.password);
    expect(user.passwordHash).toMatch(/^\$2b\$/); // bcrypt prefix
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------

describe('POST /api/auth/login', () => {
  const creds = { name: 'Login User', email: 'login@example.com', password: 'securepass' };

  beforeEach(async () => {
    await request.post('/api/auth/register').send(creds);
  });

  it('returns 200 and a cookie for valid credentials', async () => {
    const res = await request
      .post('/api/auth/login')
      .send({ email: creds.email, password: creds.password });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['set-cookie'][0]).toMatch(/token=/);
  });

  it('returns 401 for wrong password', async () => {
    const res = await request
      .post('/api/auth/login')
      .send({ email: creds.email, password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 401 for non-existent email', async () => {
    const res = await request
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(res.status).toBe(401);
    // Generic message — must not reveal whether email exists
    expect(res.body.error.message).toBe('Invalid email or password');
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/logout
// ---------------------------------------------------------------------------

describe('POST /api/auth/logout', () => {
  it('clears the cookie', async () => {
    const res = await request.post('/api/auth/logout');

    expect(res.status).toBe(200);
    // Cookie should be cleared (Max-Age=0 or Expires in past)
    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toMatch(/token=/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
  });
});

// ---------------------------------------------------------------------------
// GET /api/auth/me
// ---------------------------------------------------------------------------

describe('GET /api/auth/me', () => {
  it('returns 401 without a cookie', async () => {
    const res = await request.get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns user data for an authenticated request', async () => {
    // Register and capture the cookie
    const registerRes = await request
      .post('/api/auth/register')
      .send({ name: 'Me User', email: 'me@example.com', password: 'password123' });

    const cookie = registerRes.headers['set-cookie'][0];

    const res = await request.get('/api/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('me@example.com');
    expect(res.body.data).toHaveProperty('onboardingStatus');
    expect(res.body.data).toHaveProperty('matchStatus');
  });
});

// ---------------------------------------------------------------------------
// Safe merge rule (D-007)
// ---------------------------------------------------------------------------

describe('Safe merge rule (D-007)', () => {
  it('rejects password registration when a Google account with that email exists', async () => {
    // Simulate a Google-only account
    await User.create({
      email: 'google@example.com',
      googleId: 'google-uid-123',
      passwordHash: null,
      name: 'Google User',
    });

    const res = await request.post('/api/auth/register').send({
      name: 'Attacker',
      email: 'google@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('GOOGLE_ACCOUNT_EXISTS');
  });

  it('login returns 401 for a Google-only account (no password)', async () => {
    await User.create({
      email: 'googleonly@example.com',
      googleId: 'google-uid-456',
      passwordHash: null,
      name: 'Google Only',
    });

    const res = await request
      .post('/api/auth/login')
      .send({ email: 'googleonly@example.com', password: 'anypassword' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('GOOGLE_ACCOUNT_EXISTS');
  });
});
