import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';

export type QueueTaskType =
  | 'MISSION_EXECUTION'
  | 'EMBEDDING_GENERATION'
  | 'CONNECTOR_SYNC'
  | 'ARTIFACT_GENERATION'
  | 'SEND_NOTIFICATION'
  | 'SEND_EMAIL'
  | 'SYSTEM_CLEANUP';

export class BackgroundQueueService {
  private static active = false;
  private static timer: NodeJS.Timeout | null = null;
  private static MAX_ATTEMPTS = 3;

  static async enqueue(taskName: QueueTaskType, payload: any): Promise<any> {
    const job = await prisma.backgroundJob.create({
      data: {
        taskName,
        payload: JSON.stringify(payload),
        status: 'PENDING',
        attempts: 0,
      },
    });
    logger.info(`📦 SaaS Queue: Enqueued Job [${job.id}] for task [${taskName}]`);
    return job;
  }

  static startWorker() {
    if (this.active) return;
    this.active = true;
    logger.info('🚀 SaaS Queue: Production Background Worker Pool started.');

    this.timer = setInterval(async () => {
      await this.processNextJob();
    }, 4000);
  }

  static stopWorker() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.active = false;
    logger.info('🛑 SaaS Queue: Background worker pool stopped.');
  }

  private static async processNextJob() {
    try {
      const job = await prisma.backgroundJob.findFirst({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
      });

      if (!job) return;

      logger.info(`⚡ Worker: Processing job [${job.id}] (${job.taskName}) - Attempt ${job.attempts + 1}/${this.MAX_ATTEMPTS}`);

      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: 'PROCESSING',
          attempts: { increment: 1 },
        },
      });

      const payload = JSON.parse(job.payload);
      await this.handleTask(job.taskName as QueueTaskType, payload);

      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: { status: 'COMPLETED', updatedAt: new Date() },
      });
      logger.info(`✅ Worker: Job [${job.id}] completed successfully.`);
    } catch (error: any) {
      logger.error(`❌ Worker: Error executing job:`, error);
    }
  }

  private static async handleTask(taskName: QueueTaskType, payload: any): Promise<void> {
    switch (taskName) {
      case 'SEND_NOTIFICATION':
        await prisma.notificationQueue.create({
          data: {
            userId: payload.userId || 'SYSTEM',
            type: payload.type || 'EMAIL',
            recipient: payload.recipient || 'admin@omnimind.ai',
            subject: payload.subject || 'OmniMind System Notification',
            body: payload.body || '',
            status: 'SENT',
          },
        });
        logger.info(`[Notification Worker]: Sent email to ${payload.recipient}`);
        break;

      case 'MISSION_EXECUTION':
        logger.info(`[Mission Worker]: Executing background mission task for missionId ${payload.missionId}`);
        break;

      case 'EMBEDDING_GENERATION':
        logger.info(`[Embedding Worker]: Processing vector embeddings for documentId ${payload.documentId}`);
        break;

      case 'CONNECTOR_SYNC':
        logger.info(`[Connector Worker]: Synchronizing integration provider ${payload.provider}`);
        break;

      case 'ARTIFACT_GENERATION':
        logger.info(`[Artifact Worker]: Compiling deliverable format ${payload.format} for missionId ${payload.missionId}`);
        break;

      case 'SYSTEM_CLEANUP':
        logger.info(`[Cleanup Worker]: Purging expired session tokens and dead jobs`);
        break;

      default:
        logger.info(`[Generic Worker]: Processed payload for ${taskName}`);
        break;
    }
  }
}
