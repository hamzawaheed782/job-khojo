import { describe, it, expect } from 'vitest';
import supertest from 'supertest';
import express from 'express';
import { z } from 'zod';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { errorHandler } from '../middleware/errorHandler.js';

/** Build a minimal app with a route that uses a validation middleware. */
function makeApp(method, path, validationMiddleware, handler) {
  const app = express();
  app.use(express.json());
  app[method](path, validationMiddleware, handler);
  app.use(errorHandler);
  return app;
}

// --- validateBody ---

describe('validateBody', () => {
  const schema = z.object({
    name: z.string().min(1, 'Name is required'),
    age: z.coerce.number().int().positive(),
  });

  const app = makeApp('post', '/test', validateBody(schema), (req, res) => {
    res.json({ success: true, data: req.body });
  });

  it('passes valid body through and coerces types', async () => {
    const res = await supertest(app)
      .post('/test')
      .send({ name: 'Alice', age: '25' }); // age as string — should be coerced

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Alice');
    expect(res.body.data.age).toBe(25); // coerced to number
  });

  it('strips unknown fields', async () => {
    const res = await supertest(app)
      .post('/test')
      .send({ name: 'Bob', age: 30, extra: 'should be stripped' });

    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty('extra');
  });

  it('returns 400 VALIDATION_ERROR for missing required field', async () => {
    const res = await supertest(app).post('/test').send({ age: 25 }); // name missing

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.some(d => d.path === 'name')).toBe(true);
  });

  it('returns 400 for empty name', async () => {
    const res = await supertest(app).post('/test').send({ name: '', age: 25 });

    expect(res.status).toBe(400);
    expect(res.body.error.details.some(d => d.path === 'name')).toBe(true);
  });

  it('returns multiple errors when multiple fields are invalid', async () => {
    const res = await supertest(app).post('/test').send({});

    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(1);
  });
});

// --- validateParams ---

describe('validateParams', () => {
  const schema = z.object({ id: z.string().uuid('Must be a valid UUID') });

  const app = makeApp('get', '/items/:id', validateParams(schema), (req, res) => {
    res.json({ success: true, data: req.params });
  });

  it('passes a valid UUID param', async () => {
    const res = await supertest(app).get('/items/550e8400-e29b-41d4-a716-446655440000');
    expect(res.status).toBe(200);
  });

  it('rejects an invalid param with 400', async () => {
    const res = await supertest(app).get('/items/not-a-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// --- validateQuery ---

describe('validateQuery', () => {
  const schema = z.object({
    filter: z.enum(['all', 'applied', 'remaining']).default('all'),
  });

  const app = makeApp('get', '/jobs', validateQuery(schema), (req, res) => {
    res.json({ success: true, data: req.query });
  });

  it('passes a valid query value', async () => {
    const res = await supertest(app).get('/jobs?filter=applied');
    expect(res.status).toBe(200);
    expect(res.body.data.filter).toBe('applied');
  });

  it('applies default when query param is missing', async () => {
    const res = await supertest(app).get('/jobs');
    expect(res.status).toBe(200);
    expect(res.body.data.filter).toBe('all');
  });

  it('rejects an invalid enum value with 400', async () => {
    const res = await supertest(app).get('/jobs?filter=invalid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
