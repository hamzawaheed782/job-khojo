import { describe, it, expect } from 'vitest';
import supertest from 'supertest';
import app from '../app.js';

const request = supertest(app);

describe('GET /api/health', () => {
  it('returns 200 with success envelope', async () => {
    const res = await request.get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });
});

describe('unknown route', () => {
  it('returns 404 with error envelope', async () => {
    const res = await request.get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
