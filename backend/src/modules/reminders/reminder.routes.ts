import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  createReminderHandler,
  deleteReminderHandler,
  listRemindersHandler,
  updateReminderHandler,
} from './reminder.controller.js';
import {
  createReminderSchema,
  listRemindersQuerySchema,
  reminderIdParamsSchema,
  updateReminderSchema,
} from './reminder.validation.js';

export const remindersRouter = Router();

remindersRouter.post(
  '/reminders',
  authenticate,
  validate({ body: createReminderSchema }),
  createReminderHandler,
);
remindersRouter.get(
  '/reminders',
  authenticate,
  validate({ query: listRemindersQuerySchema }),
  listRemindersHandler,
);
remindersRouter.patch(
  '/reminders/:id',
  authenticate,
  validate({ params: reminderIdParamsSchema, body: updateReminderSchema }),
  updateReminderHandler,
);
remindersRouter.delete(
  '/reminders/:id',
  authenticate,
  validate({ params: reminderIdParamsSchema }),
  deleteReminderHandler,
);
