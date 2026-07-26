import { prisma } from '../../services/db.service';
import { PlannerService, agentEvents } from './planner.service';
import { logger } from '../../utils/logger';

export class WorkflowsService {
  static async executeWorkflow(workflowRunId: string): Promise<void> {
    try {
      const run = await prisma.workflowRun.findUnique({
        where: { id: workflowRunId },
        include: { template: true },
      });

      if (!run || !run.template) {
        logger.error(`WorkflowRun ${workflowRunId} not found or has no template`);
        return;
      }

      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: { status: 'RUNNING' },
      });

      const steps = JSON.parse(run.template.steps) as Array<{ agentId: string; goal: string }>;
      const executedRunsResults: string[] = [];

      logger.info(`Starting WorkflowRun ${workflowRunId} with ${steps.length} sequential steps.`);

      for (let i = 0; i < steps.length; i++) {
        const stepConfig = steps[i];
        
        let compiledGoal = stepConfig.goal;
        for (let j = 0; j < executedRunsResults.length; j++) {
          compiledGoal = compiledGoal.replace(new RegExp(`\\{\\{steps\\.${j}\\.result\\}\\}`, 'g'), executedRunsResults[j]);
        }

        logger.info(`Workflow ${workflowRunId} executing step ${i}: Agent ${stepConfig.agentId}`);

        // Create the AgentRun record linked to this WorkflowRun
        const agentRun = await prisma.agentRun.create({
          data: {
            agentId: stepConfig.agentId,
            userId: run.userId,
            goal: compiledGoal,
            workflowRunId,
            status: 'PENDING',
          },
        });

        // Await agent completion via event bus promises
        await new Promise<void>((resolve, reject) => {
          const onDone = (data: any) => {
            if (data.event === 'done') {
              if (data.status === 'COMPLETED') {
                executedRunsResults.push(data.result);
                cleanup();
                resolve();
              } else {
                cleanup();
                reject(new Error(`Agent step ${i} failed`));
              }
            } else if (data.event === 'error') {
              cleanup();
              reject(new Error(`Agent step ${i} errored: ${data.message}`));
            }
          };

          const cleanup = () => {
            agentEvents.off(`run:${agentRun.id}`, onDone);
          };

          agentEvents.on(`run:${agentRun.id}`, onDone);
          
          PlannerService.runAgent(agentRun.id).catch((err) => {
            cleanup();
            reject(err);
          });
        });
      }

      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: { status: 'COMPLETED' },
      });
      logger.info(`WorkflowRun ${workflowRunId} finished successfully.`);
    } catch (err: any) {
      logger.error(`WorkflowRun ${workflowRunId} failed:`, err);
      await prisma.workflowRun.update({
        where: { id: workflowRunId },
        data: { status: 'FAILED' },
      });
    }
  }
}
