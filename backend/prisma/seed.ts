import 'dotenv/config';
import { PrismaClient, TaskPriority, TaskStatus } from '@prisma/client';

const prisma = new PrismaClient();

const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
const TASK_1_ID = '00000000-0000-4000-8000-000000000101';
const TASK_2_ID = '00000000-0000-4000-8000-000000000102';
const TASK_3_ID = '00000000-0000-4000-8000-000000000103';

async function main() {
  await prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    update: { name: 'Demo User' },
    create: {
      id: DEMO_USER_ID,
      email: 'demo@taskflow.local',
      name: 'Demo User',
      settings: {
        create: {
          timezone: 'UTC',
          dailyGoalMinutes: 240,
          weekStartsOn: 1,
          inAppReminders: true,
        },
      },
    },
  });

  await prisma.task.upsert({
    where: { id: TASK_1_ID },
    update: {},
    create: {
      id: TASK_1_ID,
      userId: DEMO_USER_ID,
      title: 'Follow up with UI Designer',
      description: 'Send a Slack message to confirm wireframe delivery status.',
      rawInput: 'follow up with designer',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
    },
  });

  await prisma.task.upsert({
    where: { id: TASK_2_ID },
    update: {},
    create: {
      id: TASK_2_ID,
      userId: DEMO_USER_ID,
      title: 'Prepare sprint demo slides',
      description: 'Summarize completed API endpoints and live timer flow.',
      status: TaskStatus.PENDING,
      priority: TaskPriority.MEDIUM,
    },
  });

  const now = new Date();
  const completedAt = new Date(now.getTime() - 60 * 60 * 1000);

  await prisma.task.upsert({
    where: { id: TASK_3_ID },
    update: {},
    create: {
      id: TASK_3_ID,
      userId: DEMO_USER_ID,
      title: 'Finalize PostgreSQL schema',
      description: 'Verify partial unique index and time interval check constraints.',
      status: TaskStatus.COMPLETED,
      priority: TaskPriority.HIGH,
      completedAt,
    },
  });

  const existingLogs = await prisma.timeLog.count({
    where: { userId: DEMO_USER_ID },
  });

  if (existingLogs === 0) {
    const start1 = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const end1 = new Date(start1.getTime() + 45 * 60 * 1000);
    await prisma.timeLog.create({
      data: {
        userId: DEMO_USER_ID,
        taskId: TASK_3_ID,
        startedAt: start1,
        endedAt: end1,
        durationSeconds: 45 * 60,
        notes: 'Reviewed schema relationships and indexes',
      },
    });
  }

  console.info('Seed completed for demo@taskflow.local');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
