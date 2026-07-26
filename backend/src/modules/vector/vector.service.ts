import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';

export class VectorService {
  static async indexChunks(
    payloads: { chunkId: string; vector: number[] }[]
  ): Promise<void> {
    logger.info(`Indexing ${payloads.length} chunks in SQLite Vector Cache...`);

    try {
      const dbPayloads = payloads.map((p) => ({
        chunkId: p.chunkId,
        vector: JSON.stringify(p.vector),
      }));

      // Insert all vectors within a database transaction
      await prisma.$transaction(
        dbPayloads.map((data) =>
          prisma.embedding.create({
            data,
          })
        )
      );

      logger.info('Successfully indexed chunks in SQLite vector storage');
    } catch (error) {
      logger.error('Failed to index chunks in SQLite vector storage:', error);
      throw error;
    }
  }

  static async deleteChunks(chunkIds: string[]): Promise<void> {
    try {
      await prisma.embedding.deleteMany({
        where: {
          chunkId: { in: chunkIds },
        },
      });
      logger.info(`Deleted ${chunkIds.length} vector cache entries`);
    } catch (error) {
      logger.error('Failed to delete vector cache entries:', error);
    }
  }
}
