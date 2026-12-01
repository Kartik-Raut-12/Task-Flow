import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { env } from '../../src/config/env.js';

const canRunLiveTests = Boolean(env.DATABASE_URL && env.SUPABASE_JWT_SECRET);

async function signTestJwt(user: { id: string; email: string; name?: string }): Promise<string> {
  const key = new TextEncoder().encode(env.SUPABASE_JWT_SECRET!);
  let builder = new SignJWT({
    sub: user.id,
    email: user.email,
    ...(user.name ? { user_metadata: { full_name: user.name } } : {}),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('1h');

  if (env.SUPABASE_URL) {
    builder = builder.setIssuer(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`);
  }

  return builder.sign(key);
}

describe.skipIf(!canRunLiveTests)('Time Logs API & Business Rules', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `tl-a-${randomUUID()}@taskflow.test`,
    name: 'TimeLog User A',
  };
  const userB = {
    id: randomUUID(),
    email: `tl-b-${randomUUID()}@taskflow.test`,
    name: 'TimeLog User B',
  };

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('lists, edits, prevents overlapping edits, deletes completed logs, and protects active logs', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Refactor auth middleware' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    const base = Date.now() - 3 * 3600_000;
    const log1 = await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId,
        startedAt: new Date(base),
        endedAt: new Date(base + 1800_000),
        durationSeconds: 1800,
        notes: 'Initial session',
      },
    });
    const log2 = await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId,
        startedAt: new Date(base + 3600_000),
        endedAt: new Date(base + 5400_000),
        durationSeconds: 1800,
      },
    });
    const activeLog = await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId,
        startedAt: new Date(Date.now() - 60_000),
      },
    });

    // List completed logs only by default
    const listRes = await request(app)
      .get('/api/v1/time-logs')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);
    expect(listRes.body.meta.total).toBe(2);

    // Editing or deleting active log returns 409 ACTIVE_TIMER_IMMUTABLE
    const editActiveRes = await request(app)
      .patch(`/api/v1/time-logs/${activeLog.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ notes: 'Should fail' });
    expect(editActiveRes.status).toBe(409);
    expect(editActiveRes.body.error.code).toBe('ACTIVE_TIMER_IMMUTABLE');

    const deleteActiveRes = await request(app)
      .delete(`/api/v1/time-logs/${activeLog.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteActiveRes.status).toBe(409);
    expect(deleteActiveRes.body.error.code).toBe('ACTIVE_TIMER_IMMUTABLE');

    // Editing log2 to overlap log1 returns 409 TIME_LOG_OVERLAP
    const overlapRes = await request(app)
      .patch(`/api/v1/time-logs/${log2.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        startedAt: new Date(base + 900_000).toISOString(),
        endedAt: new Date(base + 5400_000).toISOString(),
      });
    expect(overlapRes.status).toBe(409);
    expect(overlapRes.body.error.code).toBe('TIME_LOG_OVERLAP');

    // Invalid interval (endedAt <= startedAt) returns 400
    const badRangeRes = await request(app)
      .patch(`/api/v1/time-logs/${log1.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        startedAt: new Date(base + 1800_000).toISOString(),
        endedAt: new Date(base).toISOString(),
      });
    expect(badRangeRes.status).toBe(400);
    expect(badRangeRes.body.error.code).toBe('INVALID_DATE_RANGE');

    // Valid non-overlapping edit recomputes durationSeconds
    const validEditRes = await request(app)
      .patch(`/api/v1/time-logs/${log1.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        startedAt: new Date(base).toISOString(),
        endedAt: new Date(base + 2700_000).toISOString(),
        notes: 'Extended to 45m',
      });
    expect(validEditRes.status).toBe(200);
    expect(validEditRes.body.data.durationSeconds).toBe(2700);
    expect(validEditRes.body.data.notes).toBe('Extended to 45m');

    // Cross-user isolation: User B cannot view/edit/delete User A's log
    const crossGet = await request(app)
      .get(`/api/v1/time-logs/${log1.id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossGet.status).toBe(404);

    // Delete completed log2
    const delRes = await request(app)
      .delete(`/api/v1/time-logs/${log2.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(204);
  });
});
