import { Router } from 'express';
import { MissionsController } from './missions.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validation.middleware';
import { createMissionSchema, approvalSchema } from './missions.schema';

const router = Router();

// Create and launch mission
router.post('/', authenticate, validate(createMissionSchema), MissionsController.createMission);

// Get list of user missions
router.get('/', authenticate, MissionsController.listMissions);

// Get details of specific mission
router.get('/:id', authenticate, MissionsController.getMissionDetails);

// Stream logs/progress of specific mission (SSE)
router.get('/:id/stream', authenticate, MissionsController.streamMission);

// Approve or reject pending step gate
router.post('/approval/:id', authenticate, validate(approvalSchema), MissionsController.handleApproval);

// Download specific deliverable artifact
router.get('/artifacts/:id/download', authenticate, MissionsController.downloadArtifact);

export default router;
