import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notification.service.js';
import type { ListNotificationsQuery } from './notification.types.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const listNotificationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListNotificationsQuery;
  const result = await listNotifications(requireUserId(req), query);
  res.status(200).json({
    success: true,
    data: {
      notifications: result.notifications,
      unreadCount: result.unreadCount,
    },
    meta: result.meta,
  });
});

export const markNotificationReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const notification = await markNotificationRead(requireUserId(req), req.params.id!);
  res.status(200).json({ success: true, data: notification });
});

export const markAllNotificationsReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await markAllNotificationsRead(requireUserId(req));
  res.status(200).json({ success: true, data: result });
});
