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

describe.skipIf(!canRunLiveTests)('Time Tracking API & Concurrency', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `tt-a-${randomUUID()}@taskflow.test`,
    name: 'Timer User A',
  };
  const userB = {
    id: randomUUID(),
    email: `tt-b-${randomUUID()}@taskflow.test`,
    name: 'Timer User B',
  };

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('requires authentication on all time-tracking endpoints', async () => {
    const startRes = await request(app).post('/api/v1/time-tracking/start').send({});
    expect(startRes.status).toBe(401);

    const stopRes = await request(app).post('/api/v1/time-tracking/stop').send({});
    expect(stopRes.status).toBe(401);

    const activeRes = await request(app).get('/api/v1/time-tracking/active');
    expect(activeRes.status).toBe(401);
  });

  it('starts, retrieves active, prevents second active timer, and stops cleanly', async () => {
    const tokenA = await signTestJwt(userA);

    const task1Res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Pending task to track', status: 'PENDING' });
    expect(task1Res.status).toBe(201);
    const task1Id = task1Res.body.data.id as string;

    const task2Res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Second task', status: 'IN_PROGRESS' });
    expect(task2Res.status).toBe(201);
    const task2Id = task2Res.body.data.id as string;

    // Initially idle
    const idleRes = await request(app)
      .get('/api/v1/time-tracking/active')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(idleRes.status).toBe(200);
    expect(idleRes.body.data).toBeNull();

    const stopIdleRes = await request(app)
      .post('/api/v1/time-tracking/stop')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    expect(stopIdleRes.status).toBe(404);
    expect(stopIdleRes.body.error.code).toBe('NO_ACTIVE_TIMER');

    // Start timer on task1 -> PENDING auto-transitions to IN_PROGRESS
    const startRes = await request(app)
      .post('/api/v1/time-tracking/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId: task1Id, notes: 'Deep work session' });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data).toMatchObject({
      taskId: task1Id,
      taskTitle: 'Pending task to track',
      endedAt: null,
      notes: 'Deep work session',
    });

    const task1AfterStart = await request(app)
      .get(`/api/v1/tasks/${task1Id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(task1AfterStart.status).toBe(200);
    expect(task1AfterStart.body.data.status).toBe('IN_PROGRESS');
    expect(task1AfterStart.body.data.isTracking).toBe(true);

    // Active timer endpoint returns running timer
    const activeRes = await request(app)
      .get('/api/v1/time-tracking/active')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.taskId).toBe(task1Id);
    expect(typeof activeRes.body.data.elapsedSeconds).toBe('number');

    // Starting on task2 while task1 timer is active -> 409 ACTIVE_TIMER_EXISTS
    const secondStartRes = await request(app)
      .post('/api/v1/time-tracking/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId: task2Id });
    expect(secondStartRes.status).toBe(409);
    expect(secondStartRes.body.error.code).toBe('ACTIVE_TIMER_EXISTS');

    // Stop active timer
    const stopRes = await request(app)
      .post('/api/v1/time-tracking/stop')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    expect(stopRes.status).toBe(200);
    expect(stopRes.body.data.taskId).toBe(task1Id);
    expect(stopRes.body.data.endedAt).toBeTruthy();
    expect(typeof stopRes.body.data.durationSeconds).toBe('number');

    // Active timer is now null
    const afterStopActive = await request(app)
      .get('/api/v1/time-tracking/active')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterStopActive.status).toBe(200);
    expect(afterStopActive.body.data).toBeNull();
  });

  it('rejects concurrent parallel Start requests so only one active timer is created', async () => {
    const tokenA = await signTestJwt(userA);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Concurrent start task' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/v1/time-tracking/start')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ taskId }),
      request(app)
        .post('/api/v1/time-tracking/start')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ taskId }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    await request(app)
      .post('/api/v1/time-tracking/stop')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
  });

  it('blocks tracking on COMPLETED tasks until reopened and enforces user isolation', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Task to complete' });
    const taskId = taskRes.body.data.id as string;

    await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'COMPLETED' });

    const startCompleted = await request(app)
      .post('/api/v1/time-tracking/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId });
    expect(startCompleted.status).toBe(409);
    expect(startCompleted.body.error.code).toBe('TASK_COMPLETED');

    // User B cannot track User A's task
    const crossUserStart = await request(app)
      .post('/api/v1/time-tracking/start')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ taskId });
    expect(crossUserStart.status).toBe(404);

    // Reopen task -> tracking succeeds
    await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'IN_PROGRESS' });

    const startReopened = await request(app)
      .post('/api/v1/time-tracking/start')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId });
    expect(startReopened.status).toBe(201);

    await request(app)
      .post('/api/v1/time-tracking/stop')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
  });
});
