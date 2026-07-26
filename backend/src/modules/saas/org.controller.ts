import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { TenantRequest } from './tenant.request';
import { ApiKeysService } from './keys.service';
import { UsageService } from './usage.service';
import { BackgroundQueueService } from './queue.service';
import { AuditService } from '../../services/audit.service';
import { logger } from '../../utils/logger';

export class OrgController {
  static async createOrg(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const { name, slug } = req.body;

      if (!user) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }
      const userId = user.userId;

      // 1. Create Organization and membership as OWNER
      const org = await prisma.organization.create({
        data: {
          name,
          slug,
          memberships: {
            create: {
              userId,
              role: 'OWNER',
            },
          },
          subscription: {
            create: {
              plan: 'FREE',
              status: 'ACTIVE',
            },
          },
          workspaces: {
            create: {
              name: `${name} Default Workspace`,
            },
          },
        },
      });

      // 2. Enqueue welcome notification background job
      await BackgroundQueueService.enqueue('SEND_EMAIL', {
        userId,
        recipient: user.email,
        subject: `Welcome to ${name} on OmniMind SaaS`,
        body: `Hello! Your new multi-tenant organization "${name}" is ready. Enjoy automated AI agents and employee runtimes!`,
      });

      await AuditService.log({
        userId,
        action: 'ORG_CREATED',
        details: { orgId: org.id, slug, name },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Organization created successfully',
        data: { org },
      });
    } catch (error: any) {
      logger.error('Create Organization error:', error);
      if (error.code === 'P2002') {
        res.status(400).json({ status: 'error', message: 'Organization slug is already taken' });
        return;
      }
      next(error);
    }
  }

  static async listOrgs(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const memberships = await prisma.orgMembership.findMany({
        where: { userId },
        include: {
          org: {
            include: {
              workspaces: true,
            },
          },
        },
      });

      const orgs = memberships.map((m) => ({
        id: m.org.id,
        name: m.org.name,
        slug: m.org.slug,
        role: m.role,
        workspaces: m.org.workspaces,
      }));

      res.status(200).json({ status: 'success', data: { orgs } });
    } catch (error) {
      logger.error('List organizations error:', error);
      next(error);
    }
  }

  static async getOrgUsage(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const usage = await UsageService.getUsageSummary(orgId);
      res.status(200).json({ status: 'success', data: { usage } });
    } catch (error) {
      logger.error('Get org usage error:', error);
      next(error);
    }
  }

  static async createApiKey(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { name, expiresDays } = req.body;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const { plainKey, keyRecord } = await ApiKeysService.createKey(orgId, name, expiresDays);

      res.status(201).json({
        status: 'success',
        message: 'API Key created. Copy it now, it will not be displayed again.',
        data: {
          id: keyRecord.id,
          name: keyRecord.name,
          plainKey,
          expiresAt: keyRecord.expiresAt,
        },
      });
    } catch (error) {
      logger.error('Create API Key error:', error);
      next(error);
    }
  }

  static async listApiKeys(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const keys = await ApiKeysService.listKeys(orgId);
      res.status(200).json({ status: 'success', data: { keys } });
    } catch (error) {
      logger.error('List API Keys error:', error);
      next(error);
    }
  }

  static async revokeApiKey(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { id: keyId } = req.params;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      await ApiKeysService.revokeKey(orgId, keyId);
      res.status(200).json({ status: 'success', message: 'API Key successfully revoked' });
    } catch (error) {
      logger.error('Revoke API Key error:', error);
      next(error);
    }
  }

  static async getHealth(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      // Readiness verification check (ping DB)
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({
        status: 'healthy',
        timestamp: new Date(),
        uptime: process.uptime(),
        database: 'connected',
      });
    } catch (error: any) {
      logger.error('System Health check failure:', error);
      res.status(500).json({
        status: 'unhealthy',
        timestamp: new Date(),
        error: error.message,
      });
    }
  }
}
