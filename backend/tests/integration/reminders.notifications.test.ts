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

describe.skipIf(!canRunLiveTests)('Reminders & In-App Notifications API', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `rem-a-${randomUUID()}@taskflow.test`,
    name: 'Reminder User A',
  };
  const userB = {
    id: randomUUID(),
    email: `rem-b-${randomUUID()}@taskflow.test`,
    name: 'Reminder User B',
  };

  afterAll(async () => {
    await prisma.notification.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.reminder.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.task.deleteMany({ where: { userId: { in: [userA.id, userB.id] } } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('creates, updates, deletes reminders, promotes due reminders idempotently, and marks notifications read', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Submit weekly report' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    // Past remindAt fails validation
    const pastRes = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        taskId,
        remindAt: new Date(Date.now() - 60_000).toISOString(),
      });
    expect(pastRes.status).toBe(400);

    // Create future reminder
    const futureRes = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        taskId,
        remindAt: new Date(Date.now() + 3600_000).toISOString(),
        message: 'Check metrics before sending',
      });
    expect(futureRes.status).toBe(201);
    const reminderId = futureRes.body.data.id as string;

    // Cross-user isolation
    const crossDel = await request(app)
      .delete(`/api/v1/reminders/${reminderId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossDel.status).toBe(404);

    // Move remindAt into the past directly in DB to simulate elapsed time
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { remindAt: new Date(Date.now() - 5000) },
    });

    // Concurrent GET /notifications sweeps must create exactly ONE notification
    const [notifRes1, notifRes2] = await Promise.all([
      request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokenA}`),
    ]);
    expect(notifRes1.status).toBe(200);
    expect(notifRes2.status).toBe(200);

    const checkNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(checkNotifs.status).toBe(200);
    expect(checkNotifs.body.data.notifications).toHaveLength(1);
    expect(checkNotifs.body.data.unreadCount).toBe(1);
    expect(checkNotifs.body.data.notifications[0].title).toBe('Reminder: Submit weekly report');

    const notificationId = checkNotifs.body.data.notifications[0].id as string;

    // Mark notification read
    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);

    const afterRead = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterRead.body.data.unreadCount).toBe(0);

    // Delete reminder
    const delRem = await request(app)
      .delete(`/api/v1/reminders/${reminderId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRem.status).toBe(204);
  });
});
