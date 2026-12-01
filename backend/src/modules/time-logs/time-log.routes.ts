import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  deleteTimeLogHandler,
  getTimeLogHandler,
  listTimeLogsHandler,
  updateTimeLogHandler,
} from './time-log.controller.js';
import {
  listTimeLogsQuerySchema,
  timeLogIdParamsSchema,
  updateTimeLogSchema,
} from './time-log.validation.js';

export const timeLogsRouter = Router();

timeLogsRouter.get(
  '/time-logs',
  authenticate,
  validate({ query: listTimeLogsQuerySchema }),
  listTimeLogsHandler,
);
timeLogsRouter.get(
  '/time-logs/:id',
  authenticate,
  validate({ params: timeLogIdParamsSchema }),
  getTimeLogHandler,
);
timeLogsRouter.patch(
  '/time-logs/:id',
  authenticate,
  validate({ params: timeLogIdParamsSchema, body: updateTimeLogSchema }),
  updateTimeLogHandler,
);
timeLogsRouter.delete(
  '/time-logs/:id',
  authenticate,
  validate({ params: timeLogIdParamsSchema }),
  deleteTimeLogHandler,
);
