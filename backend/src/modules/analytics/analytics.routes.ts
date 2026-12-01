import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  getProductivityAnalyticsHandler,
  getWeeklyAnalyticsHandler,
} from './analytics.controller.js';
import {
  productivityAnalyticsQuerySchema,
  weeklyAnalyticsQuerySchema,
} from './analytics.validation.js';

export const analyticsRouter = Router();

analyticsRouter.get(
  '/analytics/weekly',
  authenticate,
  validate({ query: weeklyAnalyticsQuerySchema }),
  getWeeklyAnalyticsHandler,
);
analyticsRouter.get(
  '/analytics/productivity',
  authenticate,
  validate({ query: productivityAnalyticsQuerySchema }),
  getProductivityAnalyticsHandler,
);
