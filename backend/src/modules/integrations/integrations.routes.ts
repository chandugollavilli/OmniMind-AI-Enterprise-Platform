import { Router } from 'express';
import { IntegrationsController } from './integrations.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { tenantIsolation } from '../saas/tenant.middleware';

const router = Router();

// Cloud Connectors (isolated per tenant)
router.get('/providers', authenticate, tenantIsolation, IntegrationsController.listProviders);
router.post('/connect', authenticate, tenantIsolation, IntegrationsController.connectProvider);
router.get('/accounts', authenticate, tenantIsolation, IntegrationsController.listAccounts);
router.post('/sync/:accountId', authenticate, tenantIsolation, IntegrationsController.triggerSync);

// Plugins Marketplace (isolated per tenant)
router.get('/marketplace/packages', authenticate, tenantIsolation, IntegrationsController.listMarketplacePackages);
router.post('/marketplace/install/:packageId', authenticate, tenantIsolation, IntegrationsController.installPackage);
router.get('/marketplace/categories', authenticate, tenantIsolation, IntegrationsController.listCategories);
router.post('/marketplace/packages/:packageId/reviews', authenticate, tenantIsolation, IntegrationsController.createPluginReview);
router.get('/marketplace/packages/:packageId/reviews', authenticate, tenantIsolation, IntegrationsController.listPluginReviews);

// Developer OAuth Apps (isolated per tenant)
router.post('/apps', authenticate, tenantIsolation, IntegrationsController.createDeveloperApp);
router.get('/apps', authenticate, tenantIsolation, IntegrationsController.listDeveloperApps);

export default router;
