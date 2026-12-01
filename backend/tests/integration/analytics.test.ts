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

describe.skipIf(!canRunLiveTests)('Analytics & Weekly Summaries API', () => {
  const app = createApp();
  const userA = {
    id: randomUUID(),
    email: `analytics-a-${randomUUID()}@taskflow.test`,
    name: 'Analytics User',
  };

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: userA.id } });
    await prisma.task.deleteMany({ where: { userId: userA.id } });
    await prisma.user.deleteMany({ where: { id: userA.id } });
    await prisma.$disconnect();
  });

  it('aggregates weekly breakdown matching sum of clipped daily slices and productivity distribution', async () => {
    const token = await signTestJwt(userA);

    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ timezone: 'Asia/Kolkata', weekStartsOn: 1 });

    const highTask = await prisma.task.create({
      data: {
        userId: userA.id,
        title: 'Critical architecture work',
        priority: 'HIGH',
        status: 'COMPLETED',
        completedAt: new Date('2026-12-01T10:00:00.000Z'), // Tue Dec 1 IST
      },
    });
    const medTask = await prisma.task.create({
      data: {
        userId: userA.id,
        title: 'UI Polish',
        priority: 'MEDIUM',
        status: 'IN_PROGRESS',
      },
    });

    const now = new Date();
    const recentStart = new Date(now.getTime() - 2 * 3600_000);
    const recentEnd = new Date(recentStart.getTime() + 1800_000);

    // Recent session within last 7 days for productivity range=7d
    await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId: medTask.id,
        startedAt: recentStart,
        endedAt: recentEnd,
        durationSeconds: 1800,
      },
    });

    // Fixed week (Mon 2026-11-30 .. Sun 2026-12-06 IST)
    // Midnight-crossing session between Mon Nov 30 and Tue Dec 1 IST (18:00Z -> 19:00Z)
    await prisma.timeLog.create({
      data: {
        userId: userA.id,
        taskId: highTask.id,
        startedAt: new Date('2026-11-30T18:00:00.000Z'),
        endedAt: new Date('2026-11-30T19:00:00.000Z'),
        durationSeconds: 3600,
      },
    });

    const weeklyRes = await request(app)
      .get('/api/v1/analytics/weekly?startDate=2026-11-30')
      .set('Authorization', `Bearer ${token}`);

    expect(weeklyRes.status).toBe(200);
    expect(weeklyRes.body.data.weekStart).toBe('2026-11-30');
    expect(weeklyRes.body.data.weekEnd).toBe('2026-12-06');
    expect(weeklyRes.body.data.dailyBreakdown).toHaveLength(7);

    const sumDaily = (weeklyRes.body.data.dailyBreakdown as Array<{ trackedSeconds: number }>).reduce(
      (acc, d) => acc + d.trackedSeconds,
      0,
    );
    expect(weeklyRes.body.data.totalTrackedSeconds).toBe(sumDaily);
    expect(weeklyRes.body.data.dailyBreakdown[0].trackedSeconds).toBeGreaterThanOrEqual(1800);
    expect(weeklyRes.body.data.dailyBreakdown[1].trackedSeconds).toBeGreaterThanOrEqual(1800);
    expect(weeklyRes.body.data.dailyBreakdown[1].completedTasksCount).toBe(1);

    const prodRes = await request(app)
      .get('/api/v1/analytics/productivity?range=7d')
      .set('Authorization', `Bearer ${token}`);

    expect(prodRes.status).toBe(200);
    expect(prodRes.body.data.range).toBe('7d');
    expect(prodRes.body.data.totalTrackedSeconds).toBeGreaterThanOrEqual(1800);
    expect(prodRes.body.data.byPriority.MEDIUM).toBeGreaterThanOrEqual(1800);
    expect(prodRes.body.data.byTask.some((t: { taskId: string }) => t.taskId === medTask.id)).toBe(
      true,
    );
  });
});
