import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';
import { GitHubConnector } from './sdk/github.connector';
import { BaseConnector } from './sdk/connector.sdk';
import { eventBus } from '../../services/eventbus.service';

export class SyncService {
  private static connectorsMap: Record<string, BaseConnector> = {
    GITHUB: new GitHubConnector(),
  };

  static getConnector(providerType: string): BaseConnector {
    const connector = this.connectorsMap[providerType];
    if (!connector) {
      throw new Error(`Unsupported connector provider: ${providerType}`);
    }
    return connector;
  }

  static async triggerSync(accountId: string, syncType: 'FULL' | 'INCREMENTAL'): Promise<string> {
    const account = await prisma.connectorAccount.findUnique({
      where: { id: accountId },
      include: { provider: true },
    });

    if (!account) {
      throw new Error('Connector account not found');
    }

    const job = await prisma.connectorSyncJob.create({
      data: {
        accountId,
        status: 'RUNNING',
        syncType,
        startedAt: new Date(),
      },
    });

    // Write Sync Started Log
    await prisma.connectorSyncLog.create({
      data: {
        jobId: job.id,
        level: 'INFO',
        message: `Sync Job ${job.id} started. Sync Type: ${syncType}`,
      },
    });

    // Publish event
    eventBus.publish('SyncStarted', { jobId: job.id, accountId, syncType });

    const connector = this.getConnector(account.provider.type);
    connector.sync(accountId, job.id, syncType)
      .then((result) => {
        logger.info(`Sync job ${job.id} completed status: ${result.status}`);
        eventBus.publish('SyncCompleted', { jobId: job.id, status: result.status, records: result.recordsSynced });
      })
      .catch((err) => {
        logger.error(`Error executing sync job ${job.id}:`, err);
        eventBus.publish('SyncCompleted', { jobId: job.id, status: 'FAILED', error: err.message });
      });

    logger.info(`SaaS Sync: Launched sync loop job: ${job.id} for account: ${accountId}`);
    return job.id;
  }
}
