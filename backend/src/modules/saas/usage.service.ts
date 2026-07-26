import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';

export class UsageService {
  static async recordUsage(orgId: string, feature: 'LLM_TOKENS' | 'RAG_UPLOADS' | 'AGENT_RUNS', quantity: number): Promise<void> {
    try {
      await prisma.usageRecord.create({
        data: {
          orgId,
          feature,
          quantity,
        },
      });
      logger.info(`SaaS Usage: Recorded ${quantity} units for feature: ${feature} in tenant: ${orgId}`);
    } catch (error) {
      logger.error('Failed to log tenant usage metrics:', error);
    }
  }

  static async getUsageSummary(orgId: string): Promise<Record<string, number>> {
    const records = await prisma.usageRecord.findMany({
      where: { orgId },
    });

    const summary: Record<string, number> = {
      LLM_TOKENS: 0,
      RAG_UPLOADS: 0,
      AGENT_RUNS: 0,
    };

    records.forEach((rec) => {
      if (summary[rec.feature] !== undefined) {
        summary[rec.feature] += rec.quantity;
      }
    });

    return summary;
  }
}
