import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  getActiveTimerHandler,
  startTimerHandler,
  stopTimerHandler,
} from './time-tracking.controller.js';
import { startTimerSchema, stopTimerSchema } from './time-tracking.validation.js';

export const timeTrackingRouter = Router();

timeTrackingRouter.post(
  '/time-tracking/start',
  authenticate,
  validate({ body: startTimerSchema }),
  startTimerHandler,
);
timeTrackingRouter.post(
  '/time-tracking/stop',
  authenticate,
  validate({ body: stopTimerSchema }),
  stopTimerHandler,
);
timeTrackingRouter.get('/time-tracking/active', authenticate, getActiveTimerHandler);
