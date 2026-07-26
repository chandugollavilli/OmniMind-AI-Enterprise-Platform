import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { PlannerService, agentEvents } from './planner.service';
import { RegistryService } from './registry.service';
import { WorkflowsService } from './workflows.service';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { AuditService } from '../../services/audit.service';
import { logger } from '../../utils/logger';

export class AgentsController {
  static async listAgents(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      let agents = await prisma.agent.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      if (agents.length === 0) {
        const defaults = [
          {
            name: 'Research Specialist',
            type: 'RESEARCH',
            systemPrompt: 'You are a Research Specialist. You gather details, use vector searches, query web references, and structure comprehensive factual summaries.',
            userId,
          },
          {
            name: 'Software Engineer',
            type: 'CODING',
            systemPrompt: 'You are a Principal Software Engineer. You write clean, scalable TypeScript/JavaScript codes following SOLID patterns, and format markdown structures.',
            userId,
          },
          {
            name: 'Technical Writer',
            type: 'WRITING',
            systemPrompt: 'You are an Expert Technical Writer. You write clear technical documentations, summarize PDF reports, and write comprehensive summaries.',
            userId,
          },
          {
            name: 'Project Planner',
            type: 'PLANNING',
            systemPrompt: 'You are a Strategic Project Planner. You break complex tasks down into clear milestones, create checklists, and generate roadmaps.',
            userId,
          },
        ];

        await prisma.agent.createMany({ data: defaults });
        
        agents = await prisma.agent.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
      }

      res.status(200).json({ status: 'success', data: { agents } });
    } catch (error) {
      logger.error('List agents error:', error);
      next(error);
    }
  }

  static async createAgent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { name, type, systemPrompt } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const agent = await prisma.agent.create({
        data: {
          name,
          type,
          systemPrompt,
          userId,
        },
      });

      await AuditService.log({
        userId,
        action: 'AGENT_CREATED',
        details: { agentId: agent.id, name },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({ status: 'success', data: { agent } });
    } catch (error) {
      logger.error('Create agent error:', error);
      next(error);
    }
  }

  static async deleteAgent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const agent = await prisma.agent.findUnique({ where: { id } });

      if (!agent || agent.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Agent not found' });
        return;
      }

      await prisma.agent.delete({ where: { id } });

      await AuditService.log({
        userId,
        action: 'AGENT_DELETED',
        details: { agentId: id, name: agent.name },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(200).json({ status: 'success', message: 'Agent deleted successfully' });
    } catch (error) {
      logger.error('Delete agent error:', error);
      next(error);
    }
  }

  static async runAgent(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { agentId, goal } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const agent = await prisma.agent.findUnique({ where: { id: agentId } });
      if (!agent || agent.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Agent template not found' });
        return;
      }

      const run = await prisma.agentRun.create({
        data: {
          agentId,
          userId,
          goal,
          status: 'PENDING',
        },
      });

      PlannerService.runAgent(run.id).catch((err) => {
        logger.error(`Failed async loop execution for run ${run.id}:`, err);
      });

      await AuditService.log({
        userId,
        action: 'AGENT_RUN_STARTED',
        details: { runId: run.id, agentId, goal },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Agent execution started successfully',
        data: { run },
      });
    } catch (error) {
      logger.error('Run agent error:', error);
      next(error);
    }
  }

  static async getRunsHistory(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const runs = await prisma.agentRun.findMany({
        where: { userId },
        include: {
          agent: { select: { name: true, type: true } },
          steps: {
            orderBy: { createdAt: 'asc' },
            include: { toolCalls: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json({ status: 'success', data: { runs } });
    } catch (error) {
      logger.error('Get runs history error:', error);
      next(error);
    }
  }

  static async runAgentStream(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: runId } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const run = await prisma.agentRun.findUnique({
        where: { id: runId },
      });

      if (!run || run.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Agent run not found' });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Content-Encoding', 'none');
      res.flushHeaders();

      const onEvent = (data: any) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      agentEvents.on(`run:${runId}`, onEvent);

      req.on('close', () => {
        agentEvents.off(`run:${runId}`, onEvent);
        logger.info(`SSE client disconnected from AgentRun stream: ${runId}`);
      });
    } catch (error) {
      logger.error('Agent stream error:', error);
      next(error);
    }
  }

  // --- Dynamic Tool Registry APIs ---
  static async listTools(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const tools = RegistryService.getAllTools().map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
        outputSchema: t.outputSchema,
        version: t.version,
        status: t.healthStatus,
      }));

      res.status(200).json({ status: 'success', data: { tools } });
    } catch (error) {
      logger.error('List tools error:', error);
      next(error);
    }
  }

  // --- Workflow Engine APIs ---
  static async createWorkflowTemplate(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { name, description, steps } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const template = await prisma.workflowTemplate.create({
        data: {
          name,
          description,
          steps: JSON.stringify(steps),
          userId,
        },
      });

      await AuditService.log({
        userId,
        action: 'WORKFLOW_TEMPLATE_CREATED',
        details: { templateId: template.id, name },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({ status: 'success', data: { template } });
    } catch (error) {
      logger.error('Create workflow template error:', error);
      next(error);
    }
  }

  static async listWorkflowTemplates(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const templates = await prisma.workflowTemplate.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json({ status: 'success', data: { templates } });
    } catch (error) {
      logger.error('List workflow templates error:', error);
      next(error);
    }
  }

  static async runWorkflow(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { templateId } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const template = await prisma.workflowTemplate.findUnique({
        where: { id: templateId },
      });

      if (!template || template.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Workflow template not found' });
        return;
      }

      const run = await prisma.workflowRun.create({
        data: {
          templateId,
          userId,
          status: 'PENDING',
        },
      });

      // Execute Workflow in background asynchronously
      WorkflowsService.executeWorkflow(run.id).catch((err) => {
        logger.error(`Workflow execution failed for run ${run.id}:`, err);
      });

      await AuditService.log({
        userId,
        action: 'WORKFLOW_RUN_STARTED',
        details: { workflowRunId: run.id, templateId },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Workflow execution started successfully',
        data: { run },
      });
    } catch (error) {
      logger.error('Run workflow error:', error);
      next(error);
    }
  }
}
