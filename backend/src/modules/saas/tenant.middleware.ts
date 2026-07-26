import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';
import { TenantRequest } from './tenant.request';
import crypto from 'crypto';

export async function tenantIsolation(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const apiKeyHeader = req.headers['x-api-key'] as string;

    // 1. Check if accessing via API Key
    if (apiKeyHeader) {
      const hashedKey = crypto.createHash('sha256').update(apiKeyHeader).digest('hex');
      const keyRecord = await prisma.apiKey.findUnique({
        where: { key: hashedKey },
        include: { org: true },
      });

      if (!keyRecord) {
        res.status(401).json({ status: 'error', message: 'Invalid API Key' });
        return;
      }

      if (keyRecord.expiresAt && new Date() > keyRecord.expiresAt) {
        res.status(401).json({ status: 'error', message: 'API Key expired' });
        return;
      }

      req.orgId = keyRecord.orgId;
      req.orgRole = 'ADMIN'; // API Keys act with Admin privileges
      req.user = {
        userId: 'SYSTEM_API',
        email: 'api@omnimind.ai',
        role: 'MEMBER',
      };
      
      logger.info(`SaaS Auth: API Key authenticated for tenant: ${keyRecord.orgId}`);
      next();
      return;
    }

    // 2. Fall back to User JWT Auth
    const userId = req.user?.userId;
    if (!userId) {
      res.status(401).json({ status: 'error', message: 'Unauthorized' });
      return;
    }

    const tenantIdHeader = req.headers['x-tenant-id'] as string;
    if (!tenantIdHeader) {
      res.status(400).json({ status: 'error', message: 'Missing X-Tenant-ID header' });
      return;
    }

    // Verify User has membership in target organization
    const membership = await prisma.orgMembership.findUnique({
      where: {
        orgId_userId: {
          orgId: tenantIdHeader,
          userId,
        },
      },
    });

    if (!membership) {
      res.status(403).json({ status: 'error', message: 'Access denied: Not a member of this Organization' });
      return;
    }

    req.orgId = membership.orgId;
    req.orgRole = membership.role;

    next();
  } catch (error) {
    logger.error('Tenant isolation middleware error:', error);
    res.status(500).json({ status: 'error', message: 'Internal server isolation check failure' });
  }
}
