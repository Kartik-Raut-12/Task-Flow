import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import type {
  CreateReminderInput,
  ListRemindersQuery,
  ReminderDto,
  UpdateReminderInput,
} from './reminder.types.js';

type ReminderWithTask = Prisma.ReminderGetPayload<{
  include: { task: { select: { title: true } } };
}>;

function mapReminder(row: ReminderWithTask): ReminderDto {
  return {
    id: row.id,
    userId: row.userId,
    taskId: row.taskId,
    taskTitle: row.task.title,
    remindAt: row.remindAt,
    message: row.message,
    status: row.status,
    triggeredAt: row.triggeredAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function promoteDueReminders(userId?: string): Promise<number> {
  const now = new Date();
  const dueReminders = await prisma.reminder.findMany({
    where: {
      status: 'PENDING',
      remindAt: { lte: now },
      ...(userId ? { userId } : {}),
    },
    include: {
      task: { select: { title: true, deletedAt: true } },
      user: { select: { settings: { select: { inAppReminders: true } } } },
    },
    take: 100,
  });

  let promotedCount = 0;

  for (const rem of dueReminders) {
    try {
      const createdNotification = await prisma.$transaction(async (tx) => {
        const claimed = await tx.reminder.updateMany({
          where: { id: rem.id, status: 'PENDING' },
          data: { status: 'TRIGGERED', triggeredAt: now },
        });

        if (claimed.count !== 1) {
          return false;
        }

        if (rem.task.deletedAt !== null) {
          return false;
        }

        const inAppEnabled = rem.user.settings?.inAppReminders ?? true;
        if (!inAppEnabled) {
          return false;
        }

        await tx.notification.create({
          data: {
            userId: rem.userId,
            reminderId: rem.id,
            type: 'REMINDER_DUE',
            title: `Reminder: ${rem.task.title}`,
            body: rem.message ?? `Scheduled reminder for "${rem.task.title}" is due.`,
          },
        });
        return true;
      });

      if (createdNotification) {
        promotedCount += 1;
      }
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        continue;
      }
      throw error;
    }
  }

  return promotedCount;
}

export async function createReminder(
  userId: string,
  input: CreateReminderInput,
): Promise<ReminderDto> {
  const task = await prisma.task.findFirst({
    where: { id: input.taskId, userId, deletedAt: null },
    select: { id: true, title: true },
  });

  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  if (input.remindAt.getTime() <= Date.now()) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'Reminder time must be in the future');
  }

  const created = await prisma.reminder.create({
    data: {
      userId,
      taskId: task.id,
      remindAt: input.remindAt,
      message: input.message ?? null,
      status: 'PENDING',
    },
    include: { task: { select: { title: true } } },
  });

  return mapReminder(created);
}

export async function listReminders(
  userId: string,
  query: ListRemindersQuery,
): Promise<ReminderDto[]> {
  await promoteDueReminders(userId);

  const rows = await prisma.reminder.findMany({
    where: {
      userId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.taskId ? { taskId: query.taskId } : {}),
    },
    include: { task: { select: { title: true } } },
    orderBy: { remindAt: 'asc' },
  });

  return rows.map(mapReminder);
}

export async function updateReminder(
  userId: string,
  reminderId: string,
  input: UpdateReminderInput,
): Promise<ReminderDto> {
  const existing = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Reminder not found');
  }

  const nextStatus = input.status ?? existing.status;
  const nextRemindAt = input.remindAt ?? existing.remindAt;

  if (input.remindAt !== undefined && nextStatus === 'PENDING') {
    if (nextRemindAt.getTime() <= Date.now()) {
      throw new AppError(400, 'INVALID_DATE_RANGE', 'Reminder time must be in the future');
    }
  }

  const updated = await prisma.reminder.update({
    where: { id: reminderId },
    data: {
      ...(input.remindAt !== undefined ? { remindAt: nextRemindAt } : {}),
      ...(input.message !== undefined ? { message: input.message } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.status === 'PENDING' ? { triggeredAt: null } : {}),
    },
    include: { task: { select: { title: true } } },
  });

  return mapReminder(updated);
}

export async function deleteReminder(userId: string, reminderId: string): Promise<void> {
  const existing = await prisma.reminder.findFirst({
    where: { id: reminderId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Reminder not found');
  }

  await prisma.reminder.delete({
    where: { id: reminderId },
  });
}
