import request from 'supertest';
import { describe, expect, it } from 'vitest';
import vercelHandler from '../../api/index.js';
import { createApp } from '../../src/app.js';

describe('Health & Error Handling', () => {
  const app = createApp();

  it('GET /api/v1/health returns 200 with standard envelope', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.timestamp).toBe('string');
  });

  it('Vercel serverless entrypoint handles GET /api/v1/health', async () => {
    const res = await request(vercelHandler).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('returns 404 with standard error envelope for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/v1/does-not-exist not found',
      },
    });
  });
});
