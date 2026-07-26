import { prisma } from '../../services/db.service';
import { EmbeddingService } from '../embeddings/embeddings.service';
import { logger } from '../../utils/logger';

export interface SearchResult {
  chunkId: string;
  documentId: string;
  documentName: string;
  content: string;
  pageNumber: number | null;
  score: number;
}

export class SearchService {
  static async search(
    query: string,
    documentIds: string[],
    limit: number = 5
  ): Promise<SearchResult[]> {
    logger.info(`Performing vector search for query: "${query}" across ${documentIds.length} documents`);

    if (documentIds.length === 0) {
      return [];
    }

    try {
      // 1. Generate query embedding vector using NVIDIA NIM
      const queryEmbeddings = await EmbeddingService.getEmbeddings([query], 'query');
      const queryVector = queryEmbeddings[0];

      if (!queryVector) {
        throw new Error('Failed to generate query embedding vector');
      }

      // 2. Fetch candidates from SQLite
      const dbEmbeddings = await prisma.embedding.findMany({
        where: {
          chunk: {
            documentId: { in: documentIds },
          },
        },
        include: {
          chunk: {
            include: {
              document: {
                select: { name: true },
              },
            },
          },
        },
      });

      // 3. Compute cosine similarity (dot product calculation on normalized vectors)
      const rankedResults: SearchResult[] = dbEmbeddings
        .map((emb) => {
          const vector: number[] = JSON.parse(emb.vector);
          
          let dotProduct = 0;
          const minLen = Math.min(queryVector.length, vector.length);
          for (let i = 0; i < minLen; i++) {
            dotProduct += queryVector[i] * vector[i];
          }

          return {
            chunkId: emb.chunkId,
            documentId: emb.chunk.documentId,
            documentName: emb.chunk.document.name,
            content: emb.chunk.content,
            pageNumber: emb.chunk.pageNumber,
            score: dotProduct,
          };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

      logger.info(`Vector search returned ${rankedResults.length} ranked matches`);
      return rankedResults;
    } catch (error) {
      logger.error('Failed vector search operation:', error);
      throw error;
    }
  }
}
