import cors from 'cors';
import express from 'express';
import * as rateLimitModule from 'express-rate-limit';
import * as helmetModule from 'helmet';
import { checkDatabaseConnection } from './config/database.js';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/error-handler.js';
import { notFoundHandler } from './middlewares/not-found.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { notificationsRouter } from './modules/notifications/notification.routes.js';
import { remindersRouter } from './modules/reminders/reminder.routes.js';
import { tasksRouter } from './modules/tasks/task.routes.js';
import { timeLogsRouter } from './modules/time-logs/time-log.routes.js';
import { timeTrackingRouter } from './modules/time-tracking/time-tracking.routes.js';
import { usersRouter } from './modules/users/user.routes.js';
import { asyncHandler } from './utils/async-handler.js';
import { resolveModuleDefault } from './utils/resolve-default.js';

const helmet = resolveModuleDefault(helmetModule);
const rateLimit = resolveModuleDefault(rateLimitModule);

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests without Origin (curl, health checks, server-to-server)
        if (!origin || env.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later',
        },
      },
    }),
  );

  app.get(
    '/api/v1/health',
    asyncHandler(async (_req, res) => {
      const database = await checkDatabaseConnection();
      const statusCode = database === 'disconnected' ? 503 : 200;

      res.status(statusCode).json({
        success: database !== 'disconnected',
        data: {
          status: database === 'disconnected' ? 'degraded' : 'ok',
          database,
          timestamp: new Date().toISOString(),
        },
      });
    }),
  );

  app.use('/api/v1', usersRouter);
  app.use('/api/v1', tasksRouter);
  app.use('/api/v1', timeTrackingRouter);
  app.use('/api/v1', timeLogsRouter);
  app.use('/api/v1', dashboardRouter);
  app.use('/api/v1', analyticsRouter);
  app.use('/api/v1', remindersRouter);
  app.use('/api/v1', notificationsRouter);
  app.use('/api/v1', aiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
