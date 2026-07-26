import { EventEmitter } from 'events';
import { prisma } from './db.service';
import { logger } from '../utils/logger';

class LocalEventBus extends EventEmitter {
  private static instance: LocalEventBus;

  private constructor() {
    super();
    this.on('publish', this.handleEventPublish.bind(this));
  }

  static getInstance(): LocalEventBus {
    if (!LocalEventBus.instance) {
      LocalEventBus.instance = new LocalEventBus();
    }
    return LocalEventBus.instance;
  }

  async publish(eventType: string, payload: any): Promise<void> {
    logger.info(`EventBus [Publishing]: ${eventType}`);
    this.emit('publish', { eventType, payload });
  }

  private async handleEventPublish(data: { eventType: string; payload: any }): Promise<void> {
    try {
      // Save event logs to Database
      await prisma.eventLog.create({
        data: {
          eventType: data.eventType,
          payload: JSON.stringify(data.payload),
        },
      });

      // Forward to registered handler streams
      this.emit(data.eventType, data.payload);
    } catch (error) {
      logger.error(`EventBus handler failed to process ${data.eventType}:`, error);
    }
  }
}

export const eventBus = LocalEventBus.getInstance();
