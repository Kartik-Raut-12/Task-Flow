import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { getActiveTimer, startTimer, stopTimer } from './time-tracking.service.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const startTimerHandler = asyncHandler(async (req: Request, res: Response) => {
  const timer = await startTimer(requireUserId(req), req.body);
  res.status(201).json({ success: true, data: timer });
});

export const stopTimerHandler = asyncHandler(async (req: Request, res: Response) => {
  const timer = await stopTimer(requireUserId(req), req.body);
  res.status(200).json({ success: true, data: timer });
});

export const getActiveTimerHandler = asyncHandler(async (req: Request, res: Response) => {
  const timer = await getActiveTimer(requireUserId(req));
  res.status(200).json({ success: true, data: timer });
});
