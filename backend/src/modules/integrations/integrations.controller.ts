import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { TenantRequest } from '../saas/tenant.request';
import { SyncService } from './sync.service';
import { logger } from '../../utils/logger';
import crypto from 'crypto';

export class IntegrationsController {
  static async listProviders(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      let providers = await prisma.connectorProvider.findMany();
      
      if (providers.length === 0) {
        await prisma.connectorProvider.createMany({
          data: [
            { name: 'GitHub Repositories', type: 'GITHUB', status: 'ACTIVE' },
            { name: 'Google Drive', type: 'GOOGLE_DRIVE', status: 'ACTIVE' },
            { name: 'Slack Workspaces', type: 'SLACK', status: 'ACTIVE' },
            { name: 'Notion Documents', type: 'NOTION', status: 'ACTIVE' },
          ],
        });
        providers = await prisma.connectorProvider.findMany();
      }

      res.status(200).json({ status: 'success', data: { providers } });
    } catch (error) {
      logger.error('List providers error:', error);
      next(error);
    }
  }

  static async connectProvider(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { type, credentials } = req.body;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const connector = SyncService.getConnector(type);
      const { accountId, status } = await connector.connect(orgId, credentials);

      res.status(201).json({
        status: 'success',
        message: `Successfully connected ${type} integration.`,
        data: { accountId, status },
      });
    } catch (error) {
      logger.error('Connect provider error:', error);
      next(error);
    }
  }

  static async listAccounts(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const accounts = await prisma.connectorAccount.findMany({
        where: { orgId },
        include: {
          provider: true,
          syncJobs: { orderBy: { createdAt: 'desc' }, take: 5 },
        },
      });

      res.status(200).json({ status: 'success', data: { accounts } });
    } catch (error) {
      logger.error('List accounts error:', error);
      next(error);
    }
  }

  static async triggerSync(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { accountId } = req.params;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const account = await prisma.connectorAccount.findFirst({
        where: { id: accountId, orgId },
      });

      if (!account) {
        res.status(404).json({ status: 'error', message: 'Connector account not found' });
        return;
      }

      const jobId = await SyncService.triggerSync(accountId, 'INCREMENTAL');

      res.status(200).json({
        status: 'success',
        message: 'Sync task enqueued in background',
        data: { jobId },
      });
    } catch (error) {
      logger.error('Trigger sync error:', error);
      next(error);
    }
  }

  static async listMarketplacePackages(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      let packages = await prisma.marketplacePackage.findMany();

      if (packages.length === 0) {
        await prisma.marketplacePackage.createMany({
          data: [
            { name: 'DevOps Pipeline Coordinator Agent', description: 'Deploys code scripts and runs regression check timeline logs.', type: 'AGENT' },
            { name: 'NVIDIA NIM API Integrations Connector', description: 'Dynamic bindings for LLamaInstruct and NeMo embeddings models.', type: 'CONNECTOR' },
            { name: 'SaaS Billing Metering Template', description: 'Calculates active usage indexes and compiles invoices billing reports.', type: 'WORKFLOW' },
            { name: 'Cybersecurity Audit Analyzer Pack', description: 'Scans vector scopes and checks database access constraints.', type: 'AGENT' },
          ],
        });
        packages = await prisma.marketplacePackage.findMany();
      }

      res.status(200).json({ status: 'success', data: { packages } });
    } catch (error) {
      logger.error('List packages error:', error);
      next(error);
    }
  }

  static async installPackage(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { packageId } = req.params;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const pkg = await prisma.marketplacePackage.findUnique({
        where: { id: packageId },
      });

      if (!pkg) {
        res.status(404).json({ status: 'error', message: 'Package not found' });
        return;
      }

      const installation = await prisma.pluginInstallation.create({
        data: {
          orgId,
          packageId,
          status: 'ACTIVE',
        },
      });

      await prisma.marketplacePackage.update({
        where: { id: packageId },
        data: { downloads: { increment: 1 } },
      });

      res.status(201).json({
        status: 'success',
        message: `Installed package ${pkg.name} successfully`,
        data: { installation },
      });
    } catch (error) {
      logger.error('Install package error:', error);
      next(error);
    }
  }

  static async createDeveloperApp(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      const { name, redirectUri } = req.body;

      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const clientId = `om_client_${crypto.randomBytes(8).toString('hex')}`;
      const clientSecret = `om_secret_${crypto.randomBytes(16).toString('hex')}`;

      const app = await prisma.developerApp.create({
        data: {
          orgId,
          name,
          clientId,
          clientSecret,
          redirectUri,
        },
      });

      res.status(201).json({ status: 'success', data: { app } });
    } catch (error) {
      logger.error('Create developer app error:', error);
      next(error);
    }
  }

  static async listDeveloperApps(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const orgId = req.orgId;
      if (!orgId) {
        res.status(403).json({ status: 'error', message: 'Forbidden' });
        return;
      }

      const apps = await prisma.developerApp.findMany({
        where: { orgId },
      });

      res.status(200).json({ status: 'success', data: { apps } });
    } catch (error) {
      logger.error('List developer apps error:', error);
      next(error);
    }
  }

  static async createPluginReview(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { packageId } = req.params;
      const { rating, comment } = req.body;
      const user = await prisma.user.findFirst(); // Link review to mock active user
      const userId = user ? user.id : '';

      const review = await prisma.pluginReview.create({
        data: {
          packageId,
          userId,
          rating: Number(rating),
          comment,
        },
      });

      res.status(201).json({ status: 'success', data: { review } });
    } catch (error) {
      logger.error('Create review error:', error);
      next(error);
    }
  }

  static async listPluginReviews(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { packageId } = req.params;
      const reviews = await prisma.pluginReview.findMany({
        where: { packageId },
      });

      res.status(200).json({ status: 'success', data: { reviews } });
    } catch (error) {
      logger.error('List reviews error:', error);
      next(error);
    }
  }

  static async listCategories(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      let categories = await prisma.marketplaceCategory.findMany();

      if (categories.length === 0) {
        await prisma.marketplaceCategory.createMany({
          data: [
            { name: 'AI Agents', slug: 'ai-agents' },
            { name: 'Connectors', slug: 'connectors' },
            { name: 'Workflow Templates', slug: 'workflow-templates' },
            { name: 'Themes & UI Widgets', slug: 'themes' },
          ],
        });
        categories = await prisma.marketplaceCategory.findMany();
      }

      res.status(200).json({ status: 'success', data: { categories } });
    } catch (error) {
      logger.error('List categories error:', error);
      next(error);
    }
  }
}

