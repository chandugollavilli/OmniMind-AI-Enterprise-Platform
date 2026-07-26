import { prisma } from '../../services/db.service';
import { logger } from '../../utils/logger';
import { AIService } from '../../services/ai.service';
import { ArtifactsService } from './artifacts.service';
import EventEmitter from 'events';

export const missionEvents = new EventEmitter();

export class MissionExecutorService {
  static async runMission(missionId: string): Promise<void> {
    try {
      const mission = await prisma.mission.findUnique({
        where: { id: missionId },
        include: { steps: { orderBy: { createdAt: 'asc' } } },
      });

      if (!mission) {
        logger.error(`Mission ${missionId} not found`);
        return;
      }

      await prisma.mission.update({
        where: { id: missionId },
        data: { status: 'RUNNING' },
      });
      await this.log(missionId, 'INFO', `Mission "${mission.name}" started. Executor queue initialized.`);
      missionEvents.emit(`mission:${missionId}`, { event: 'status', status: 'RUNNING' });

      for (const step of mission.steps) {
        if (step.status === 'COMPLETED') {
          continue;
        }

        const hasApprovalPending = await prisma.approvalRequest.findFirst({
          where: { missionId, stepId: step.id, status: 'PENDING' },
        });

        if (step.status === 'WAITING_APPROVAL' || hasApprovalPending) {
          logger.info(`Step ${step.id} is waiting for user approval. Pausing execution queue.`);
          await prisma.mission.update({
            where: { id: missionId },
            data: { status: 'PAUSED' },
          });
          await this.log(missionId, 'WARN', `Step [${step.title}] requires human confirmation. Queue paused.`);
          missionEvents.emit(`mission:${missionId}`, { event: 'status', status: 'PAUSED' });
          return;
        }

        const hasBeenApproved = await prisma.approvalRequest.findFirst({
          where: { missionId, stepId: step.id, status: 'APPROVED' },
        });

        if (step.status === 'PENDING' && !hasBeenApproved) {
          const isSensitive = step.title.toLowerCase().includes('report') || 
                              step.title.toLowerCase().includes('code') || 
                              step.title.toLowerCase().includes('plan');

          if (isSensitive) {
            await prisma.missionStep.update({
              where: { id: step.id },
              data: { status: 'WAITING_APPROVAL' },
            });
            const approval = await prisma.approvalRequest.create({
              data: {
                missionId,
                stepId: step.id,
                title: `Approve Step: ${step.title}`,
                description: `Verify outcomes and parameters for task: "${step.description}" before executing.`,
                status: 'PENDING',
              },
            });

            await prisma.mission.update({
              where: { id: missionId },
              data: { status: 'PAUSED' },
            });

            await this.log(missionId, 'WARN', `Step [${step.title}] requires human confirmation. Gate request created: ${approval.id}`);
            missionEvents.emit(`mission:${missionId}`, { 
              event: 'waiting_approval', 
              stepId: step.id, 
              approvalId: approval.id,
              title: step.title,
              description: step.description
            });
            return;
          }
        }

        await prisma.missionStep.update({
          where: { id: step.id },
          data: { status: 'RUNNING' },
        });
        await this.log(missionId, 'INFO', `Executing Step: "${step.title}" (${step.type})...`);
        missionEvents.emit(`mission:${missionId}`, { event: 'step_start', stepId: step.id, title: step.title });

        const prompt = `You are a virtual employee performing Step "${step.title}" for the goal: "${mission.goal}".
Description: "${step.description}".
Execute this task and output the compiled result details.`;

        const responseText = await AIService.chat([
          { role: 'system', content: `You are an AI Employee specialist in ${step.type}. Output professional, production-level findings.` },
          { role: 'user', content: prompt }
        ], 'meta/llama3-70b-instruct');

        await prisma.missionStep.update({
          where: { id: step.id },
          data: { status: 'COMPLETED', output: responseText },
        });

        await this.log(missionId, 'INFO', `Completed Step: "${step.title}". Output generated.`);
        missionEvents.emit(`mission:${missionId}`, { event: 'step_end', stepId: step.id, output: responseText });
      }

      await this.log(missionId, 'INFO', 'All mission steps completed. Launching Artifact Generator...');
      missionEvents.emit(`mission:${missionId}`, { event: 'compiling_artifacts' });

      const updatedSteps = await prisma.missionStep.findMany({
        where: { missionId },
        orderBy: { createdAt: 'asc' },
      });

      const compiledContent = updatedSteps.map(s => `## Step: ${s.title}\nType: ${s.type}\n\n${s.output || ''}`).join('\n\n');

      const formats: ('PDF' | 'PPTX' | 'DOCX' | 'XLSX' | 'MD' | 'CSV' | 'SQL' | 'JSON' | 'CODE')[] = [
        'PDF', 'DOCX', 'PPTX', 'XLSX', 'MD', 'CSV'
      ];

      for (const format of formats) {
        const artifactName = `${mission.name} - Report`;
        const { filePath, fileSize } = await ArtifactsService.generate(missionId, artifactName, format, compiledContent);
        
        const artifact = await prisma.missionArtifact.create({
          data: {
            missionId,
            name: `${artifactName} (${format})`,
            fileType: format,
            filePath,
            fileSize,
          },
        });

        await prisma.artifactVersion.create({
          data: {
            artifactId: artifact.id,
            versionNumber: 1,
            filePath,
            fileSize,
          },
        });
      }

      await prisma.mission.update({
        where: { id: missionId },
        data: { status: 'COMPLETED' },
      });

      await this.log(missionId, 'INFO', `Mission "${mission.name}" completed successfully. Deliverables generated.`);
      missionEvents.emit(`mission:${missionId}`, { event: 'done', status: 'COMPLETED' });

    } catch (error: any) {
      logger.error(`Error in MissionExecutorService for run ${missionId}:`, error);
      await prisma.mission.update({
        where: { id: missionId },
        data: { status: 'FAILED' },
      });
      await this.log(missionId, 'ERROR', `Mission execution failed: ${error.message}`);
      missionEvents.emit(`mission:${missionId}`, { event: 'error', message: error.message });
    }
  }

  private static async log(missionId: string, level: 'INFO' | 'WARN' | 'ERROR', message: string) {
    try {
      await prisma.missionLog.create({
        data: {
          missionId,
          level,
          message,
        },
      });
      missionEvents.emit(`mission:${missionId}`, { event: 'log', level, message, createdAt: new Date() });
    } catch (e) {
      logger.error('Failed to write mission log:', e);
    }
  }
}
