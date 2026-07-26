import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';

export class MemoryService {
  static async get(userId: string, key: string, type: 'CONVERSATION' | 'WORKSPACE' | 'AGENT' | 'USER_PREFERENCE'): Promise<string | null> {
    try {
      const record = await prisma.agentMemory.findUnique({
        where: {
          userId_key_type: { userId, key, type },
        },
      });
      return record ? record.value : null;
    } catch (error) {
      logger.error(`Failed to get memory key "${key}" of type "${type}":`, error);
      return null;
    }
  }

  static async set(userId: string, key: string, value: string, type: 'CONVERSATION' | 'WORKSPACE' | 'AGENT' | 'USER_PREFERENCE'): Promise<void> {
    try {
      await prisma.agentMemory.upsert({
        where: {
          userId_key_type: { userId, key, type },
        },
        update: { value },
        create: { userId, key, value, type },
      });
    } catch (error) {
      logger.error(`Failed to set memory key "${key}" of type "${type}":`, error);
    }
  }

  static async clearAgentMemory(userId: string): Promise<void> {
    try {
      await prisma.agentMemory.deleteMany({
        where: { userId, type: 'AGENT' },
      });
      logger.info(`Cleared AGENT memory parameters for user ${userId}`);
    } catch (error) {
      logger.error(`Failed to clear agent memory for user ${userId}:`, error);
    }
  }
}
