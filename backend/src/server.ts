import { createApp } from './app.js';
import { disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info(`Task-Flow API listening on port ${env.PORT}`, {
    nodeEnv: env.NODE_ENV,
  });
});

function shutdown(signal: string) {
  logger.info(`Received ${signal}, closing HTTP server`);
  server.close(async (err) => {
    if (err) {
      logger.error('Error during HTTP server shutdown', { error: err.message });
      await disconnectDatabase();
      process.exit(1);
    }
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
