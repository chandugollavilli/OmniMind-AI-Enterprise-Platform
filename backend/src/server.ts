import app from './app';
import { env } from './config/env';
import { prisma } from './services/db.service';
import { logger } from './utils/logger';

import { RegistryService } from './modules/agents/registry.service';
import { BackgroundQueueService } from './modules/saas/queue.service';

const server = app.listen(env.PORT, async () => {
  try {
    await prisma.$connect();
    logger.info('🔌 Connected to Database via Prisma successfully');
    
    await RegistryService.syncToDatabase();

    // Start SaaS Background job queue worker
    BackgroundQueueService.startWorker();

    logger.info(`🚀 Server running on port ${env.PORT} in ${env.NODE_ENV} mode`);
  } catch (error) {
    logger.error('❌ Failed to connect to the database on start:', error);
    process.exit(1);
  }
});

const shutdown = async (signal: string) => {
  logger.info(`Received ${signal}. Shutting down server gracefully...`);
  
  // Stop background queue worker
  BackgroundQueueService.stopWorker();

  server.close(async () => {
    logger.info('Express server closed.');
    await prisma.$disconnect();
    logger.info('Database connections closed.');
    process.exit(0);
  });

  setTimeout(() => {
    logger.error('Force shutdown triggered: took too long to close resources.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
