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

  it('enforces auth, validation, ownership, and soft-deleted task guards', async () => {
    const unauthRem = await request(app).get('/api/v1/reminders');
    expect(unauthRem.status).toBe(401);

    const unauthNotif = await request(app).get('/api/v1/notifications');
    expect(unauthNotif.status).toBe(401);

    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Guarded task' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

    // Past remindAt rejected
    const pastRes = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId, remindAt: new Date(Date.now() - 60_000).toISOString() });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe('INVALID_DATE_RANGE');

    // User B cannot create reminder on User A's task
    const crossCreate = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ taskId, remindAt: new Date(Date.now() + 60_000).toISOString() });
    expect(crossCreate.status).toBe(404);

    // Soft-deleted task cannot accept reminders and dismisses existing PENDING reminders
    const remRes = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId, remindAt: new Date(Date.now() + 3600_000).toISOString() });
    expect(remRes.status).toBe(201);
    const remId = remRes.body.data.id as string;

    await request(app).delete(`/api/v1/tasks/${taskId}`).set('Authorization', `Bearer ${tokenA}`);

    const afterSoftDelete = await prisma.reminder.findUnique({ where: { id: remId } });
    expect(afterSoftDelete?.status).toBe('DISMISSED');

    const createOnDeleted = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId, remindAt: new Date(Date.now() + 3600_000).toISOString() });
    expect(createOnDeleted.status).toBe(404);
  });

  it('promotes due reminders idempotently, supports rescheduling TRIGGERED reminders, and handles read-all', async () => {
    const tokenA = await signTestJwt(userA);
    const tokenB = await signTestJwt(userB);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Submit weekly report' });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id as string;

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

    // Future reminder does not trigger prematurely
    const prematureNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(prematureNotifs.status).toBe(200);
    expect(prematureNotifs.body.data.notifications).toHaveLength(0);

    // Cross-user isolation on reminder & notification
    const crossPatch = await request(app)
      .patch(`/api/v1/reminders/${reminderId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ status: 'DISMISSED' });
    expect(crossPatch.status).toBe(404);

    // Move remindAt into the past directly in DB to simulate due time
    await prisma.reminder.update({
      where: { id: reminderId },
      data: { remindAt: new Date(Date.now() - 5000) },
    });

    // Concurrent GET /notifications + GET /reminders must produce exactly ONE notification
    const [notifRes1, notifRes2, remListRes] = await Promise.all([
      request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokenA}`),
      request(app)
        .get(`/api/v1/reminders?taskId=${taskId}`)
        .set('Authorization', `Bearer ${tokenA}`),
    ]);
    expect(notifRes1.status).toBe(200);
    expect(notifRes2.status).toBe(200);
    expect(remListRes.status).toBe(200);
    expect(remListRes.body.data[0].status).toBe('TRIGGERED');
    expect(remListRes.body.meta).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    });

    // Verify reminder pagination (page=1&limit=1 and page=2&limit=1)
    const extraRem = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        taskId,
        remindAt: new Date(Date.now() + 7200_000).toISOString(),
        message: 'Second page reminder',
      });
    expect(extraRem.status).toBe(201);

    const page1Res = await request(app)
      .get(`/api/v1/reminders?taskId=${taskId}&page=1&limit=1`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(page1Res.status).toBe(200);
    expect(page1Res.body.data).toHaveLength(1);
    expect(page1Res.body.meta).toMatchObject({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const page2Res = await request(app)
      .get(`/api/v1/reminders?taskId=${taskId}&page=2&limit=1`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(page2Res.status).toBe(200);
    expect(page2Res.body.data).toHaveLength(1);
    expect(page2Res.body.data[0].id).toBe(extraRem.body.data.id);

    await request(app)
      .delete(`/api/v1/reminders/${extraRem.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`);

    const checkNotifs = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(checkNotifs.body.data.notifications).toHaveLength(1);
    expect(checkNotifs.body.data.unreadCount).toBe(1);
    expect(checkNotifs.body.data.notifications[0].title).toBe('Reminder: Submit weekly report');

    const firstNotificationId = checkNotifs.body.data.notifications[0].id as string;

    // Cross-user mark-read rejected
    const crossRead = await request(app)
      .patch(`/api/v1/notifications/${firstNotificationId}/read`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(crossRead.status).toBe(404);

    // Reopening TRIGGERED reminder without future remindAt fails 400
    const reopenPast = await request(app)
      .patch(`/api/v1/reminders/${reminderId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'PENDING' });
    expect(reopenPast.status).toBe(400);

    // Rescheduling TRIGGERED reminder with a future date succeeds & creates a 2nd notification once due
    const rescheduleRes = await request(app)
      .patch(`/api/v1/reminders/${reminderId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        status: 'PENDING',
        remindAt: new Date(Date.now() + 3600_000).toISOString(),
        message: 'Second ping',
      });
    expect(rescheduleRes.status).toBe(200);
    expect(rescheduleRes.body.data.status).toBe('PENDING');
    expect(rescheduleRes.body.data.triggeredAt).toBeNull();

    await prisma.reminder.update({
      where: { id: reminderId },
      data: { remindAt: new Date(Date.now() - 2000) },
    });

    const afterSecondDue = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterSecondDue.status).toBe(200);
    expect(afterSecondDue.body.data.notifications).toHaveLength(2);
    expect(afterSecondDue.body.data.unreadCount).toBe(2);

    // Mark single read, then mark-all read
    const readOne = await request(app)
      .patch(`/api/v1/notifications/${firstNotificationId}/read`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readOne.status).toBe(200);
    expect(readOne.body.data.isRead).toBe(true);

    const readAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.updatedCount).toBe(1);

    const afterReadAll = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(afterReadAll.body.data.notifications).toHaveLength(0);
    expect(afterReadAll.body.data.unreadCount).toBe(0);
  });

  it('respects DISMISSED status and inAppReminders=false setting', async () => {
    const tokenA = await signTestJwt(userA);

    const taskRes = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Muted settings task' });
    const taskId = taskRes.body.data.id as string;

    // 1. Dismissed reminder never fires
    const rem1Res = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId, remindAt: new Date(Date.now() + 3600_000).toISOString() });
    const rem1Id = rem1Res.body.data.id as string;

    const dismissRes = await request(app)
      .patch(`/api/v1/reminders/${rem1Id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'DISMISSED' });
    expect(dismissRes.status).toBe(200);
    expect(dismissRes.body.data.status).toBe('DISMISSED');

    await prisma.reminder.update({
      where: { id: rem1Id },
      data: { remindAt: new Date(Date.now() - 2000) },
    });

    // 2. inAppReminders=false suppresses notification creation even when reminder triggers
    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ inAppReminders: false });

    const rem2Res = await request(app)
      .post('/api/v1/reminders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ taskId, remindAt: new Date(Date.now() + 3600_000).toISOString() });
    const rem2Id = rem2Res.body.data.id as string;

    await prisma.reminder.update({
      where: { id: rem2Id },
      data: { remindAt: new Date(Date.now() - 2000) },
    });

    const notifsBefore = await prisma.notification.count({ where: { userId: userA.id } });
    await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${tokenA}`);
    const notifsAfter = await prisma.notification.count({ where: { userId: userA.id } });

    expect(notifsAfter).toBe(notifsBefore);

    const rem2After = await prisma.reminder.findUnique({ where: { id: rem2Id } });
    expect(rem2After?.status).toBe('TRIGGERED');

    // Re-enable inAppReminders
    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ inAppReminders: true });
  });
});
