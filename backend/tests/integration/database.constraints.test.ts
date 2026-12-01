import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabaseUrl)('PostgreSQL Schema & Constraints', () => {
  const prisma = new PrismaClient();
  const testUserId = randomUUID();

  afterAll(async () => {
    await prisma.timeLog.deleteMany({ where: { userId: testUserId } });
    await prisma.task.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { id: testUserId } });
    await prisma.$disconnect();
  });

  it('enforces one active timer per user via partial unique index', async () => {
    await prisma.user.create({
      data: {
        id: testUserId,
        email: `constraint-${testUserId}@taskflow.test`,
        settings: { create: {} },
      },
    });

    const task = await prisma.task.create({
      data: {
        userId: testUserId,
        title: 'Constraint test task',
      },
    });

    const firstStart = new Date();
    await prisma.timeLog.create({
      data: {
        userId: testUserId,
        taskId: task.id,
        startedAt: firstStart,
      },
    });

    await expect(
      prisma.timeLog.create({
        data: {
          userId: testUserId,
          taskId: task.id,
          startedAt: new Date(firstStart.getTime() + 1000),
        },
      }),
    ).rejects.toThrow();
  });

  it('enforces valid time interval CHECK constraint on time_logs', async () => {
    const task = await prisma.task.findFirstOrThrow({ where: { userId: testUserId } });
    const now = new Date();

    await expect(
      prisma.timeLog.create({
        data: {
          userId: testUserId,
          taskId: task.id,
          startedAt: now,
          endedAt: new Date(now.getTime() - 1000),
          durationSeconds: 0,
        },
      }),
    ).rejects.toThrow();
  });
});
