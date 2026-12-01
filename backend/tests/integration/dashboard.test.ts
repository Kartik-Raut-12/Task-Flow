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

describe.skipIf(!canRunLiveTests)('Daily Dashboard Summary & Timezone Clipping', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `dash-a-${randomUUID()}@taskflow.test`,
    name: 'Dashboard User',
  };

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: userA.id } });
    await prisma.task.deleteMany({ where: { userId: userA.id } });
    await prisma.user.deleteMany({ where: { id: userA.id } });
    await prisma.$disconnect();
  });

  it('calculates timezone-aware daily summary, clips midnight sessions, and keeps deleted task logs', async () => {
    const token = await signTestJwt(userA);

    // Provision user & set timezone to Asia/Kolkata (+05:30)
    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ timezone: 'Asia/Kolkata', dailyGoalMinutes: 120 });

    const activeTask = await prisma.task.create({
      data: { userId: userA.id, title: 'Build dashboard', status: 'IN_PROGRESS' },
    });
    const completedTodayTask = await prisma.task.create({
      data: {
        userId: userA.id,
        title: 'Write schema docs',
        status: 'COMPLETED',
        completedAt: new Date('2026-12-01T06:00:00.000Z'), // 11:30 IST on 2026-12-01
      },
    });
    const deletedTask = await prisma.task.create({
      data: {
        userId: userA.id,
        title: 'Old deleted task',
        status: 'PENDING',
        deletedAt: new Date('2026-12-01T10:00:00.000Z'),
      },
    });

    // Session 1: crosses midnight in IST (2026-11-30T18:00Z -> 19:00Z = 23:30 IST -> 00:30 IST Dec 1)
    // Contributes 1800s to 2026-12-01
    await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId: activeTask.id,
        startedAt: new Date('2026-11-30T18:00:00.000Z'),
        endedAt: new Date('2026-11-30T19:00:00.000Z'),
        durationSeconds: 3600,
      },
    });

    // Session 2: inside 2026-12-01 IST on deleted task (1200s)
    await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId: deletedTask.id,
        startedAt: new Date('2026-12-01T04:00:00.000Z'),
        endedAt: new Date('2026-12-01T04:20:00.000Z'),
        durationSeconds: 1200,
      },
    });

    // Session 3: outside 2026-12-01 IST (2026-12-01T19:00Z -> 20:00Z is 2026-12-02 IST)
    await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId: activeTask.id,
        startedAt: new Date('2026-12-01T19:00:00.000Z'),
        endedAt: new Date('2026-12-01T20:00:00.000Z'),
        durationSeconds: 3600,
      },
    });

    const res = await request(app)
      .get('/api/v1/dashboard/daily?date=2026-12-01')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      date: '2026-12-01',
      timezone: 'Asia/Kolkata',
      totalTrackedSeconds: 3000, // 1800 + 1200
      dailyGoalMinutes: 120,
      taskCounts: {
        pending: 0, // deletedTask excluded
        inProgress: 1,
        completedToday: 1,
        totalCompleted: 1,
      },
    });

    expect(res.body.data.completedTasksToday).toHaveLength(1);
    expect(res.body.data.completedTasksToday[0].taskId).toBe(completedTodayTask.id);

    expect(res.body.data.tasksWorkedOn).toHaveLength(2);
    const deletedWorked = res.body.data.tasksWorkedOn.find(
      (t: { taskId: string }) => t.taskId === deletedTask.id,
    );
    expect(deletedWorked).toMatchObject({
      trackedSecondsToday: 1200,
      isTaskDeleted: true,
    });
  });
});
