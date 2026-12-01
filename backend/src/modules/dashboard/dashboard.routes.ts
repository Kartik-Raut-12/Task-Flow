import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { getDailyDashboardHandler } from './dashboard.controller.js';
import { dailyDashboardQuerySchema } from './dashboard.validation.js';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/dashboard/daily',
  authenticate,
  validate({ query: dailyDashboardQuerySchema }),
  getDailyDashboardHandler,
);
