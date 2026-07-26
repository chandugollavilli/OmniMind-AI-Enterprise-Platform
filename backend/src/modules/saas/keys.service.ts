import { prisma } from '../../services/db.service';
import crypto from 'crypto';
import { logger } from '../../utils/logger';

export class ApiKeysService {
  static async createKey(orgId: string, name: string, expiresDays?: number): Promise<{ plainKey: string; keyRecord: any }> {
    const rawKey = `om_${crypto.randomBytes(24).toString('hex')}`;
    const hashedKey = crypto.createHash('sha256').update(rawKey).digest('hex');
    
    let expiresAt: Date | null = null;
    if (expiresDays) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiresDays);
    }

    const keyRecord = await prisma.apiKey.create({
      data: {
        orgId,
        key: hashedKey,
        name,
        expiresAt,
      },
    });

    logger.info(`SaaS Keys: Created API Key "${name}" for org: ${orgId}`);

    return {
      plainKey: rawKey,
      keyRecord,
    };
  }

  static async listKeys(orgId: string) {
    return prisma.apiKey.findMany({
      where: { orgId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async revokeKey(orgId: string, keyId: string): Promise<void> {
    const key = await prisma.apiKey.findFirst({
      where: { id: keyId, orgId },
    });

    if (!key) {
      throw new Error('API Key not found or unauthorized');
    }

    await prisma.apiKey.delete({
      where: { id: keyId },
    });

    logger.info(`SaaS Keys: Revoked API Key id: ${keyId} for org: ${orgId}`);
  }
}
