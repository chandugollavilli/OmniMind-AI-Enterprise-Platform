import { Router } from 'express';
import { OrgController } from './org.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { tenantIsolation } from './tenant.middleware';
import { validate } from '../../middlewares/validation.middleware';
import { createOrgSchema, createKeySchema } from './org.schema';

const router = Router();

// Public readiness & liveness checker
router.get('/health', OrgController.getHealth);

// Organizations management
router.post('/', authenticate, validate(createOrgSchema), OrgController.createOrg);
router.get('/', authenticate, OrgController.listOrgs);

// Usage metering reports (isolated per tenant)
router.get('/usage', authenticate, tenantIsolation, OrgController.getOrgUsage);

// Developer API Keys configuration (isolated per tenant)
router.post('/keys', authenticate, tenantIsolation, validate(createKeySchema), OrgController.createApiKey);
router.get('/keys', authenticate, tenantIsolation, OrgController.listApiKeys);
router.delete('/keys/:id', authenticate, tenantIsolation, OrgController.revokeApiKey);

export default router;
