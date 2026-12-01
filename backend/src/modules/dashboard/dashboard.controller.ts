import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { getDailyDashboard } from './dashboard.service.js';

export const getDailyDashboardHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const dateParam = typeof req.query.date === 'string' ? req.query.date : undefined;
  const summary = await getDailyDashboard(req.user.id, dateParam);
  res.status(200).json({ success: true, data: summary });
});
