import type { NotificationType } from '@prisma/client';

export interface NotificationDto {
  id: string;
  userId: string;
  reminderId: string | null;
  type: NotificationType;
  title: string;
  body: string | null;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface ListNotificationsQuery {
  unreadOnly: boolean;
  page: number;
  limit: number;
}

export interface NotificationsListResult {
  notifications: NotificationDto[];
  unreadCount: number;
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
