import { Response, NextFunction } from 'express';
import { prisma } from '../services/db.service';
import { TenantRequest } from '../modules/saas/tenant.request';
import { SyncService } from '../modules/integrations/sync.service';
import { logger } from '../utils/logger';

export class SearchController {
  static async globalSearch(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const query = req.query.q as string;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden: Organization tenant required' });
        return;
      }

      if (!query) {
        res.status(400).json({ status: 'error', message: 'Missing search query q' });
        return;
      }

      logger.info(`Federated Search: Executing global query "${query}" for tenant: ${orgId}`);

      // 1. Search internal document RAG chunks
      const user = await prisma.user.findFirst(); // Find first user context if needed, or scan all chunks
      const matchedChunks = await prisma.documentChunk.findMany({
        where: {
          content: { contains: query },
        },
        include: {
          document: true,
        },
        take: 5,
      });

      const chunkResults = matchedChunks.map((c) => ({
        title: c.document.name,
        source: 'Documents RAG Store',
        url: `/documents/${c.documentId}`,
        snippet: c.content.substring(0, 180) + '...',
        score: 0.95,
      }));

      // 2. Fetch search results from active integrations
      const integrationsResults: any[] = [];
      const accounts = await prisma.connectorAccount.findMany({
        where: { orgId, status: 'CONNECTED' },
        include: { provider: true },
      });

      for (const account of accounts) {
        try {
          const connector = SyncService.getConnector(account.provider.type);
          const results = await connector.search(account.id, query);
          integrationsResults.push(...results);
        } catch (e: any) {
          logger.error(`Integration search failed for account ${account.id}:`, e);
        }
      }

      // 3. Aggregate and sort by score
      const federatedResults = [...chunkResults, ...integrationsResults].sort((a, b) => b.score - a.score);

      res.status(200).json({
        status: 'success',
        query,
        count: federatedResults.length,
        data: {
          results: federatedResults,
        },
      });
    } catch (error) {
      logger.error('Federated Search Error:', error);
      next(error);
    }
  }
}
