import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';
import { DocumentExtractor } from '../utils/extractors';
import { TextChunker } from '../utils/chunker';
import { EmbeddingService } from '../embeddings/embeddings.service';
import { VectorService } from '../vector/vector.service';
import { AuditService } from '../../services/audit.service';

interface Job {
  documentId: string;
  buffer: Buffer;
}

class IndexerWorker {
  private queue: Job[] = [];
  private isProcessing = false;

  async addJob(documentId: string, buffer: Buffer) {
    this.queue.push({ documentId, buffer });
    logger.info(`Added document ${documentId} to processing queue. Queue length: ${this.queue.length}`);
    this.triggerProcess();
  }

  private async triggerProcess() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const job = this.queue.shift();
      if (job) {
        try {
          await this.processJob(job);
        } catch (err) {
          logger.error(`Job execution error on doc ${job.documentId}:`, err);
        }
      }
    }

    this.isProcessing = false;
  }

  private async processJob(job: Job) {
    const { documentId, buffer } = job;
    logger.info(`Starting background indexing for document: ${documentId}`);

    try {
      // 1. Fetch document metadata
      const doc = await prisma.document.findUnique({
        where: { id: documentId },
      });

      if (!doc) {
        logger.error(`Document ${documentId} not found in DB`);
        return;
      }

      // 2. Extract Text (State: EXTRACTING)
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'EXTRACTING' },
      });
      const pages = await DocumentExtractor.extract(buffer, doc.mimeType);

      // 3. Chunk Pages (State: CHUNKING)
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'CHUNKING' },
      });
      const chunkInputs = TextChunker.chunkPages(pages);

      if (chunkInputs.length === 0) {
        throw new Error('No text content could be extracted from this file');
      }

      // 4. Save Chunks to Database
      const savedChunks = await prisma.$transaction(
        chunkInputs.map((c) =>
          prisma.documentChunk.create({
            data: {
              documentId,
              content: c.content,
              pageNumber: c.pageNumber,
              chunkIndex: c.chunkIndex,
            },
          })
        )
      );

      // 5. Generate and Index Embeddings (State: EMBEDDING)
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'EMBEDDING' },
      });

      const batchSize = 8;
      const indexPayloads: { chunkId: string; vector: number[] }[] = [];

      for (let i = 0; i < savedChunks.length; i += batchSize) {
        const batch = savedChunks.slice(i, i + batchSize);
        const batchTexts = batch.map((c) => c.content);
        
        const vectors = await EmbeddingService.getEmbeddings(batchTexts, 'passage');

        for (let j = 0; j < batch.length; j++) {
          if (vectors[j]) {
            indexPayloads.push({
              chunkId: batch[j].id,
              vector: vectors[j],
            });
          }
        }
      }

      // 6. Write vectors to Vector DB / Cache
      await VectorService.indexChunks(indexPayloads);

      // 7. Update status to INDEXED
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'INDEXED' },
      });

      await AuditService.log({
        userId: doc.userId,
        action: 'DOCUMENT_INDEX_SUCCESS',
        details: { documentId, name: doc.name, chunksCount: savedChunks.length },
      });

      logger.info(`Successfully finished indexing document ${documentId}`);
    } catch (error: any) {
      logger.error(`Failed to index document ${documentId}:`, error);

      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'FAILED' },
      });

      const failedDoc = await prisma.document.findUnique({
        where: { id: documentId },
        select: { userId: true, name: true },
      });

      if (failedDoc) {
        await AuditService.log({
          userId: failedDoc.userId,
          action: 'DOCUMENT_INDEX_FAILED',
          details: { documentId, name: failedDoc.name, error: error.message },
        });
      }
    }
  }
}

export const indexerWorker = new IndexerWorker();
