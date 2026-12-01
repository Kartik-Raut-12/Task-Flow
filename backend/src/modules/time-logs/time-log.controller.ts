import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  deleteTimeLog,
  getTimeLogById,
  listTimeLogs,
  updateTimeLog,
} from './time-log.service.js';
import type { ListTimeLogsQuery } from './time-log.types.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const listTimeLogsHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListTimeLogsQuery;
  const result = await listTimeLogs(requireUserId(req), query);
  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
});

export const getTimeLogHandler = asyncHandler(async (req: Request, res: Response) => {
  const log = await getTimeLogById(requireUserId(req), req.params.id!);
  res.status(200).json({ success: true, data: log });
});

export const updateTimeLogHandler = asyncHandler(async (req: Request, res: Response) => {
  const log = await updateTimeLog(requireUserId(req), req.params.id!, req.body);
  res.status(200).json({ success: true, data: log });
});

export const deleteTimeLogHandler = asyncHandler(async (req: Request, res: Response) => {
  await deleteTimeLog(requireUserId(req), req.params.id!);
  res.status(204).send();
});
