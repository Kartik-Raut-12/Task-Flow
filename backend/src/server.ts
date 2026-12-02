import { createApp } from './app.js';
import { disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { promoteDueReminders } from './modules/reminders/reminder.service.js';
import { logger } from './utils/logger.js';

const app = createApp();

if (!process.env.VERCEL) {
  const server = app.listen(env.PORT, () => {
    logger.info(`Task-Flow API listening on port ${env.PORT}`, {
      nodeEnv: env.NODE_ENV,
    });
  });

  let reminderInterval: ReturnType<typeof setInterval> | null = null;
  if (env.NODE_ENV !== 'test' && env.DATABASE_URL) {
    reminderInterval = setInterval(() => {
      promoteDueReminders().catch((err) => {
        logger.warn('Background reminder sweeper failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }, 60_000);
  }

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}, closing HTTP server`);
    if (reminderInterval) {
      clearInterval(reminderInterval);
      reminderInterval = null;
    }
    server.close(async (err) => {
      if (err) {
        logger.error('Error during HTTP server shutdown', { error: err.message });
        await disconnectDatabase();
        process.exit(1);
      }
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

export default app;
