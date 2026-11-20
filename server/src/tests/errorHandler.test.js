import { describe, it, expect } from 'vitest';
import supertest from 'supertest';
import express from 'express';
import { z } from 'zod';
import { errorHandler } from '../middleware/errorHandler.js';
import { AppError } from '../utils/AppError.js';

/** Build a minimal Express app that triggers a specific error. */
function makeApp(triggerError) {
  const app = express();
  app.use(express.json());
  app.get('/test', (_req, _res, next) => {
    try {
      triggerError();
    } catch (err) {
      next(err);
    }
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler middleware', () => {
  it('formats a ZodError as 400 VALIDATION_ERROR with details', async () => {
    const schema = z.object({ name: z.string().min(1) });
    const app = makeApp(() => {
      const result = schema.safeParse({ name: '' });
      if (!result.success) throw result.error;
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(res.body.error.details[0]).toHaveProperty('path');
    expect(res.body.error.details[0]).toHaveProperty('message');
  });

  it('formats an AppError with its own statusCode and code', async () => {
    const app = makeApp(() => {
      throw new AppError(409, 'CONFLICT', 'Email already registered');
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.message).toBe('Email already registered');
  });

  it('formats a 404 AppError correctly', async () => {
    const app = makeApp(() => {
      throw new AppError(404, 'NOT_FOUND', 'User not found');
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('formats a Mongoose duplicate-key error as 409 CONFLICT', async () => {
    const app = makeApp(() => {
      const err = new Error('Duplicate key');
      err.code = 11000;
      err.keyPattern = { email: 1 };
      throw err;
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('formats a Mongoose CastError as 400 INVALID_ID', async () => {
    const app = makeApp(() => {
      const err = new Error('Cast error');
      err.name = 'CastError';
      throw err;
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  it('formats a multer file-size error as 413 FILE_TOO_LARGE', async () => {
    const app = makeApp(() => {
      const err = new Error('File too large');
      err.code = 'LIMIT_FILE_SIZE';
      throw err;
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('formats an unknown error as 500 INTERNAL_ERROR', async () => {
    const app = makeApp(() => {
      throw new Error('Something unexpected');
    });

    const res = await supertest(app).get('/test');
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
  });
});
