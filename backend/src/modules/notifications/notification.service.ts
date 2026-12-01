import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { promoteDueReminders } from '../reminders/reminder.service.js';
import type {
  ListNotificationsQuery,
  NotificationDto,
  NotificationsListResult,
} from './notification.types.js';

export async function listNotifications(
  userId: string,
  query: ListNotificationsQuery,
): Promise<NotificationsListResult> {
  await promoteDueReminders(userId);

  const where = {
    userId,
    ...(query.unreadOnly ? { isRead: false } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    notifications,
    unreadCount,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<NotificationDto> {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Notification not found');
  }

  if (existing.isRead) {
    return existing;
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<{ updatedCount: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });

  return { updatedCount: result.count };
}
