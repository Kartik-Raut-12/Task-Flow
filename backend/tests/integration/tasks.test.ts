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

describe.skipIf(!canRunLiveTests)('Tasks API & Business Rules', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `tasks-a-${randomUUID()}@taskflow.test`,
    name: 'Tasks User A',
  };
  const userB = {
    id: randomUUID(),
    email: `tasks-b-${randomUUID()}@taskflow.test`,
    name: 'Tasks User B',
  };

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.reminder.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests and invalid payloads', async () => {
    const unauthRes = await request(app).get('/api/v1/tasks');
    expect(unauthRes.status).toBe(401);

    const tokenA = await signTestJwt(userA);

    const badCreateRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: '', status: 'INVALID_STATUS' });
    expect(badCreateRes.status).toBe(400);
    expect(badCreateRes.body.error.code).toBe('VALIDATION_ERROR');

    const badIdRes = await request(app)
      .get('/api/v1/tasks/not-a-uuid')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(badIdRes.status).toBe(400);
  });

  it('supports task CRUD, filtering, search, pagination, and status lifecycle', async () => {
    const tokenA = await signTestJwt(userA);

    const create1 = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Design database schema',
        description: 'Review PostgreSQL indexes',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
      });
    expect(create1.status).toBe(201);
    expect(create1.body.data).toMatchObject({
      title: 'Design database schema',
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      totalTrackedSeconds: 0,
      isTracking: false,
    });

    const create2 = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Follow up with designer',
        priority: 'LOW',
      });
    expect(create2.status).toBe(201);

    const searchRes = await request(app)
      .get('/api/v1/tasks?search=designer&priority=LOW&page=1&limit=10')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].id).toBe(create2.body.data.id);
    expect(searchRes.body.meta.total).toBe(1);

    // Mark task 1 as COMPLETED -> sets completedAt; reopen -> clears completedAt
    const completeRes = await request(app)
      .patch(`/api/v1/tasks/${create1.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'COMPLETED' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.completedAt).toBeTruthy();

    const reopenRes = await request(app)
      .patch(`/api/v1/tasks/${create1.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'IN_PROGRESS' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.status).toBe('IN_PROGRESS');
    expect(reopenRes.body.data.completedAt).toBeNull();

    const detailRes = await request(app)
      .get(`/api/v1/tasks/${create1.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.recentTimeLogs).toEqual([]);
  });

  it('enforces cross-user isolation between User A and User B', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const createdA = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'User A private task' });
    expect(createdA.status).toBe(201);
    const taskAId = createdA.body.data.id as string;

    const getB = await request(app)
      .get(`/api/v1/tasks/${taskAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(404);

    const patchB = await request(app)
      .patch(`/api/v1/tasks/${taskAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Hacked title' });
    expect(patchB.status).toBe(404);

    const deleteB = await request(app)
      .delete(`/api/v1/tasks/${taskAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteB.status).toBe(404);
  });

  it('blocks completing or deleting a task with an active timer and preserves historical logs on soft delete', async () => {
    const tokenA = await signTestJwt(userA);

    const created = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Task with logs', status: 'IN_PROGRESS' });
    expect(created.status).toBe(201);
    const taskId = created.body.data.id as string;

    // Insert an active TimeLog directly to verify active-timer guards in Phase 5
    const activeLog = await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId,
        startedAt: new Date(Date.now() - 60_000),
      },
    });

    const completeBlocked = await request(app)
      .patch(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'COMPLETED' });
    expect(completeBlocked.status).toBe(409);
    expect(completeBlocked.body.error.code).toBe('ACTIVE_TIMER_RUNNING');

    const deleteBlocked = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteBlocked.status).toBe(409);
    expect(deleteBlocked.body.error.code).toBe('ACTIVE_TIMER_RUNNING');

    // Complete the TimeLog and add a PENDING reminder, then soft-delete the task
    await prisma.timeLog.update({
      where: { id: activeLog.id },
      data: { endedAt: new Date(), durationSeconds: 60 },
    });
    const reminder = await prisma.reminder.create({
      data: {
        userId: userA.id,
        taskId,
        remindAt: new Date(Date.now() + 3600_000),
      },
    });

    const deleteOk = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteOk.status).toBe(204);

    const getDeleted = await request(app)
      .get(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(getDeleted.status).toBe(404);

    // Historical TimeLog remains intact & PENDING reminder is DISMISSED
    const persistedLog = await prisma.timeLog.findUnique({ where: { id: activeLog.id } });
    expect(persistedLog).not.toBeNull();
    expect(persistedLog?.durationSeconds).toBe(60);

    const updatedReminder = await prisma.reminder.findUnique({ where: { id: reminder.id } });
    expect(updatedReminder?.status).toBe('DISMISSED');
  });
});
