import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  createReminder,
  deleteReminder,
  listReminders,
  updateReminder,
} from './reminder.service.js';
import type { ListRemindersQuery } from './reminder.types.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const createReminderHandler = asyncHandler(async (req: Request, res: Response) => {
  const reminder = await createReminder(requireUserId(req), req.body);
  res.status(201).json({ success: true, data: reminder });
});

export const listRemindersHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListRemindersQuery;
  const result = await listReminders(requireUserId(req), query);
  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
});

export const updateReminderHandler = asyncHandler(async (req: Request, res: Response) => {
  const reminder = await updateReminder(requireUserId(req), req.params.id!, req.body);
  res.status(200).json({ success: true, data: reminder });
});

export const deleteReminderHandler = asyncHandler(async (req: Request, res: Response) => {
  await deleteReminder(requireUserId(req), req.params.id!);
  res.status(204).send();
});
