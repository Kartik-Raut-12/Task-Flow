import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';

const canRunLiveAuthTests = Boolean(env.DATABASE_URL && env.SUPABASE_JWT_SECRET);

async function signTestJwt(user: {
  id: string;
  email: string;
  name?: string;
  expiresIn?: string | number;
  secretOverride?: string;
}): Promise<string> {
  const key = new TextEncoder().encode(user.secretOverride ?? env.SUPABASE_JWT_SECRET!);
  let builder = new SignJWT({
    sub: user.id,
    email: user.email,
    ...(user.name ? { user_metadata: { full_name: user.name } } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime(user.expiresIn ?? '1h');

  if (env.SUPABASE_URL) {
    builder = builder.setIssuer(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`);
  }

  return builder.sign(key);
}

describe.skipIf(!canRunLiveAuthTests)('Authentication & User Isolation', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `user-a-${randomUUID()}@taskflow.test`,
    name: 'User Alpha',
  };
  const userB = {
    id: randomUUID(),
    email: `user-b-${randomUUID()}@taskflow.test`,
    name: 'User Beta',
  };

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [userA.id, userB.id] } },
    });
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to protected user and settings routes with 401', async () => {
    const endpoints = [
      { method: 'get' as const, path: '/api/v1/users/me' },
      { method: 'patch' as const, path: '/api/v1/users/me' },
      { method: 'get' as const, path: '/api/v1/settings' },
      { method: 'patch' as const, path: '/api/v1/settings' },
    ];

    for (const endpoint of endpoints) {
      const res = await request(app)[endpoint.method](endpoint.path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects forged and expired JWT tokens with 401', async () => {
    const forgedToken = await signTestJwt({
      ...userA,
      secretOverride: 'forged-secret-that-does-not-match-supabase',
    });
    const forgedRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${forgedToken}`);
    expect(forgedRes.status).toBe(401);
    expect(forgedRes.body.error.code).toBe('UNAUTHORIZED');

    const expiredToken = await signTestJwt({
      ...userA,
      expiresIn: -30,
    });
    const expiredRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('auto-provisions User and UserSettings once on first authenticated call', async () => {
    const tokenA = await signTestJwt(userA);

    const firstRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`);

    expect(firstRes.status).toBe(200);
    expect(firstRes.body.success).toBe(true);
    expect(firstRes.body.data).toMatchObject({
      id: userA.id,
      email: userA.email,
      name: userA.name,
      settings: {
        timezone: 'UTC',
        dailyGoalMinutes: 240,
        weekStartsOn: 1,
        inAppReminders: true,
      },
    });

    // Second call reuses existing records without duplicate errors
    const secondRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(secondRes.status).toBe(200);

    const userCount = await prisma.user.count({ where: { id: userA.id } });
    expect(userCount).toBe(1);
  });

  it('isolates profile and settings between User A and User B and validates timezone', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const invalidTzRes = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timezone: 'Mars/Olympus_Mons' });
    expect(invalidTzRes.status).toBe(400);
    expect(invalidTzRes.body.error.code).toBe('INVALID_TIMEZONE');

    const updateARes = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ timezone: 'Asia/Kolkata', dailyGoalMinutes: 300 });
    expect(updateARes.status).toBe(200);
    expect(updateARes.body.data).toMatchObject({
      timezone: 'Asia/Kolkata',
      dailyGoalMinutes: 300,
    });

    // User B must still see its own isolated profile and default UTC settings
    const getBProfileRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getBProfileRes.status).toBe(200);
    expect(getBProfileRes.body.data.id).toBe(userB.id);
    expect(getBProfileRes.body.data.email).toBe(userB.email);
    expect(getBProfileRes.body.data.settings.timezone).toBe('UTC');
    expect(getBProfileRes.body.data.settings.dailyGoalMinutes).toBe(240);

    const updateBProfileRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Beta Updated' });
    expect(updateBProfileRes.status).toBe(200);
    expect(updateBProfileRes.body.data.name).toBe('Beta Updated');

    // Verify User A's profile remains untouched
    const getARes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(getARes.status).toBe(200);
    expect(getARes.body.data.name).toBe(userA.name);
    expect(getARes.body.data.settings.timezone).toBe('Asia/Kolkata');
  });

  it('rejects provisioning a second account id with the same email regardless of casing', async () => {
    const duplicateToken = await signTestJwt({
      id: randomUUID(),
      email: userA.email.toUpperCase(),
      name: 'Duplicate User',
    });

    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${duplicateToken}`);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });
});
