import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { ChatController } from '../controllers/chat.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validation.middleware';
import { registerSchema, loginSchema, refreshSchema } from '../controllers/auth.schema';
import { createChatSchema, streamPromptSchema } from '../controllers/chat.schema';

import documentsRouter from '../modules/documents/documents.routes';
import agentsRouter from '../modules/agents/agents.routes';
import missionsRouter from '../modules/missions/missions.routes';
import orgsRouter from '../modules/saas/org.routes';
import integrationsRouter from '../modules/integrations/integrations.routes';
import { SearchController } from '../controllers/search.controller';
import { tenantIsolation } from '../modules/saas/tenant.middleware';

const router = Router();

// Auth Routes
router.post('/auth/register', validate(registerSchema), AuthController.register);
router.post('/auth/login', validate(loginSchema), AuthController.login);
router.post('/auth/refresh', validate(refreshSchema), AuthController.refresh);
router.post('/auth/logout', AuthController.logout);
router.get('/auth/profile', authenticate, AuthController.getProfile);

// Chat Routes
router.post('/chats', authenticate, validate(createChatSchema), ChatController.createChat);
router.get('/chats', authenticate, ChatController.listChats);
router.get('/chats/:id/messages', authenticate, ChatController.getChatMessages);
router.post('/chats/:id/stream', authenticate, validate(streamPromptSchema), ChatController.streamResponse);

// Global Federated Search Route
router.get('/search', authenticate, tenantIsolation, SearchController.globalSearch);

// Document Intelligence Routes
router.use('/documents', documentsRouter);

// Agent System Routes
router.use('/agents', agentsRouter);

// Autonomous AI Employee Mission Routes
router.use('/missions', missionsRouter);

// SaaS Multi-Tenancy Organization Routes
router.use('/orgs', orgsRouter);

// integrations & Marketplace Routes
router.use('/integrations', integrationsRouter);

export default router;
