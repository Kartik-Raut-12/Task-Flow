import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  listNotificationsHandler,
  markAllNotificationsReadHandler,
  markNotificationReadHandler,
} from './notification.controller.js';
import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema,
} from './notification.validation.js';

export const notificationsRouter = Router();

notificationsRouter.get(
  '/notifications',
  authenticate,
  validate({ query: listNotificationsQuerySchema }),
  listNotificationsHandler,
);
notificationsRouter.patch(
  '/notifications/read-all',
  authenticate,
  markAllNotificationsReadHandler,
);
notificationsRouter.patch(
  '/notifications/:id/read',
  authenticate,
  validate({ params: notificationIdParamsSchema }),
  markNotificationReadHandler,
);
