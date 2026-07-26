import { Router } from 'express';
import { AgentsController } from './agents.controller';
import { authenticate } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validation.middleware';
import { 
  createAgentSchema, 
  runAgentSchema, 
  createWorkflowTemplateSchema, 
  runWorkflowSchema 
} from './agents.schema';

const router = Router();

// Retrieve all agents (custom & auto-seeded system presets)
router.get('/', authenticate, AgentsController.listAgents);

// Create custom agent template
router.post('/', authenticate, validate(createAgentSchema), AgentsController.createAgent);

// Delete custom agent template
router.delete('/:id', authenticate, AgentsController.deleteAgent);

// Initialize a goal run task
router.post('/run', authenticate, validate(runAgentSchema), AgentsController.runAgent);

// Stream run updates in real-time via Server-Sent Events (SSE)
router.get('/run/:id/stream', authenticate, AgentsController.runAgentStream);

// Fetch previous run list execution histories
router.get('/history', authenticate, AgentsController.getRunsHistory);

// Retrieve available tools from registry
router.get('/tools', authenticate, AgentsController.listTools);

// Create reusable workflow templates
router.post('/workflows', authenticate, validate(createWorkflowTemplateSchema), AgentsController.createWorkflowTemplate);

// Retrieve list of workflow templates
router.get('/workflows', authenticate, AgentsController.listWorkflowTemplates);

// Launch sequential multi-agent workflow
router.post('/workflows/run', authenticate, validate(runWorkflowSchema), AgentsController.runWorkflow);

export default router;
