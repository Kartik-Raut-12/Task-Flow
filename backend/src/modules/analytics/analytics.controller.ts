import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { getProductivityAnalytics, getWeeklyAnalytics } from './analytics.service.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const getWeeklyAnalyticsHandler = asyncHandler(async (req: Request, res: Response) => {
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
  const data = await getWeeklyAnalytics(requireUserId(req), startDate);
  res.status(200).json({ success: true, data });
});

export const getProductivityAnalyticsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const range = req.query.range === '30d' ? '30d' : '7d';
    const data = await getProductivityAnalytics(requireUserId(req), range);
    res.status(200).json({ success: true, data });
  },
);
