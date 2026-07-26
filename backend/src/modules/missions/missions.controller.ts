import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { MissionPlannerService } from './planner.service';
import { MissionExecutorService, missionEvents } from './executor.service';
import { AuditService } from '../../services/audit.service';
import { logger } from '../../utils/logger';
import path from 'path';
import fs from 'fs';

export class MissionsController {
  static async createMission(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { name, goal } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const plannedSteps = await MissionPlannerService.plan(goal);

      const mission = await prisma.mission.create({
        data: {
          name,
          goal,
          userId,
          status: 'PENDING',
          steps: {
            create: plannedSteps.map((step) => ({
              title: step.title,
              description: step.description,
              type: step.type,
              status: 'PENDING',
            })),
          },
        },
        include: { steps: true },
      });

      MissionExecutorService.runMission(mission.id).catch((err) => {
        logger.error(`Error launching executor run ${mission.id}:`, err);
      });

      await AuditService.log({
        userId,
        action: 'MISSION_CREATED',
        details: { missionId: mission.id, name, goal },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Mission created and execution plan launched successfully',
        data: { mission },
      });
    } catch (error) {
      logger.error('Create mission error:', error);
      next(error);
    }
  }

  static async listMissions(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const missions = await prisma.mission.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
          steps: { orderBy: { createdAt: 'asc' } },
          artifacts: true,
        },
      });

      res.status(200).json({ status: 'success', data: { missions } });
    } catch (error) {
      logger.error('List missions error:', error);
      next(error);
    }
  }

  static async getMissionDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const mission = await prisma.mission.findUnique({
        where: { id },
        include: {
          steps: { orderBy: { createdAt: 'asc' } },
          artifacts: true,
          logs: { orderBy: { createdAt: 'asc' } },
          approvals: { where: { status: 'PENDING' } },
        },
      });

      if (!mission || mission.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Mission not found' });
        return;
      }

      res.status(200).json({ status: 'success', data: { mission } });
    } catch (error) {
      logger.error('Get mission details error:', error);
      next(error);
    }
  }

  static async streamMission(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: missionId } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const mission = await prisma.mission.findUnique({ where: { id: missionId } });
      if (!mission || mission.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Mission not found' });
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

      missionEvents.on(`mission:${missionId}`, onEvent);

      req.on('close', () => {
        missionEvents.off(`mission:${missionId}`, onEvent);
        logger.info(`SSE Client disconnected from Mission: ${missionId}`);
      });
    } catch (error) {
      logger.error('Stream mission error:', error);
      next(error);
    }
  }

  static async handleApproval(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: approvalId } = req.params;
      const { status } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const approval = await prisma.approvalRequest.findUnique({
        where: { id: approvalId },
        include: { mission: true },
      });

      if (!approval || approval.mission.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Approval request not found' });
        return;
      }

      await prisma.approvalRequest.update({
        where: { id: approvalId },
        data: { status },
      });

      const nextStepStatus = status === 'APPROVED' ? 'PENDING' : 'FAILED';
      if (approval.stepId) {
        await prisma.missionStep.update({
          where: { id: approval.stepId },
          data: { status: nextStepStatus },
        });
      }

      await AuditService.log({
        userId,
        action: `MISSION_STEP_${status}`,
        details: { approvalId, stepId: approval.stepId, status },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      if (status === 'APPROVED') {
        MissionExecutorService.runMission(approval.missionId).catch((err) => {
          logger.error('Error resuming mission execution:', err);
        });
      } else {
        await prisma.mission.update({
          where: { id: approval.missionId },
          data: { status: 'FAILED' },
        });
        missionEvents.emit(`mission:${approval.missionId}`, { event: 'status', status: 'FAILED' });
      }

      res.status(200).json({
        status: 'success',
        message: `Step has been successfully ${status.toLowerCase()}`,
      });
    } catch (error) {
      logger.error('Handle approval error:', error);
      next(error);
    }
  }

  static async downloadArtifact(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: artifactId } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const artifact = await prisma.missionArtifact.findUnique({
        where: { id: artifactId },
        include: { mission: true },
      });

      if (!artifact || artifact.mission.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Artifact file not found or unauthorized' });
        return;
      }

      const filePath = path.resolve(artifact.filePath);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ status: 'error', message: 'Physical file not found on disk' });
        return;
      }

      res.download(filePath, path.basename(filePath));
    } catch (error) {
      logger.error('Download artifact error:', error);
      next(error);
    }
  }
}
