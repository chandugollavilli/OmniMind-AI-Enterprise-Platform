import { prisma } from '../../services/db.service';
import { RegistryService } from './registry.service';
import { AIService } from '../../services/ai.service';
import { logger } from '../../utils/logger';
import EventEmitter from 'events';

export const agentEvents = new EventEmitter();

export class PlannerService {
  static async runAgent(runId: string): Promise<void> {
    try {
      const run = await prisma.agentRun.findUnique({
        where: { id: runId },
        include: { agent: true },
      });

      if (!run) {
        logger.error(`AgentRun ${runId} not found`);
        return;
      }

      // Update status to RUNNING
      await prisma.agentRun.update({
        where: { id: runId },
        data: { status: 'RUNNING' },
      });
      agentEvents.emit(`run:${runId}`, { event: 'status', status: 'RUNNING' });

      // Fetch dynamic tools definition
      const registeredTools = RegistryService.getAllTools();
      const toolsSchemaList = registeredTools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      }));

      const systemMessage = `${run.agent.systemPrompt}

You are an advanced AI Agent designed to achieve the following goal: "${run.goal}".
You can use tools to gather information. At each step, you must output either a tool call OR your final answer.

FORMAT RULES:
1. To make a tool call, output:
<thought>Your reasoning about why you need this tool.</thought>
<call:toolName>{ "argName": "value" }</call:toolName>

2. To output your final answer once you have gathered all facts, output:
<thought>Your summary thoughts.</thought>
<final_answer>Detailed final answer to the user's goal.</final_answer>

Available Tools:
${JSON.stringify(toolsSchemaList, null, 2)}

Constraints:
- You are allowed a maximum of 5 loops.
- Do not make multiple tool calls in a single turn.
- Only output JSON for the tool arguments inside the <call:toolName> tag.
`;

      const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
        { role: 'system', content: systemMessage },
        { role: 'user', content: `Start your execution loop. Goal: "${run.goal}"` },
      ];

      let currentStep = 1;
      const maxSteps = 5;
      let finalResult = '';
      let isDone = false;

      while (currentStep <= maxSteps && !isDone) {
        logger.info(`Running AgentRun ${runId} Step ${currentStep}/${maxSteps}`);
        
        agentEvents.emit(`run:${runId}`, { event: 'step_start', step: currentStep });

        const responseText = await AIService.chat(messages, 'meta/llama3-70b-instruct');
        logger.info(`Agent Response: ${responseText}`);

        const thoughtMatch = responseText.match(/<thought>([\s\S]*?)<\/thought>/);
        const thought = thoughtMatch ? thoughtMatch[1].trim() : 'Analyzing goal and determining next action...';

        const toolMatch = responseText.match(/<call:(\w+)>([\s\S]*?)<\/call:\1>/);
        const finalAnswerMatch = responseText.match(/<final_answer>([\s\S]*?)<\/final_answer>/);

        const stepRecord = await prisma.agentStep.create({
          data: {
            runId,
            thought,
            status: 'RUNNING',
          },
        });

        agentEvents.emit(`run:${runId}`, {
          event: 'step_thought',
          stepId: stepRecord.id,
          thought,
          stepIndex: currentStep,
        });

        if (toolMatch) {
          const toolName = toolMatch[1];
          const toolInputStr = toolMatch[2].trim();
          let toolInput = {};
          
          try {
            toolInput = JSON.parse(toolInputStr);
          } catch (e) {
            toolInput = { rawInput: toolInputStr };
          }

          const toolCallRecord = await prisma.toolCall.create({
            data: {
              stepId: stepRecord.id,
              toolName,
              input: JSON.stringify(toolInput),
            },
          });

          agentEvents.emit(`run:${runId}`, {
            event: 'tool_start',
            stepId: stepRecord.id,
            toolCallId: toolCallRecord.id,
            toolName,
            input: toolInput,
          });

          // Fetch tool from dynamic registry
          const tool = RegistryService.getTool(toolName);
          let toolOutput = '';

          if (tool) {
            toolOutput = await tool.execute(toolInput, { userId: run.userId });
          } else {
            toolOutput = `Error: Tool "${toolName}" is not registered in the tool registry.`;
          }

          await prisma.toolCall.update({
            where: { id: toolCallRecord.id },
            data: { output: toolOutput },
          });

          agentEvents.emit(`run:${runId}`, {
            event: 'tool_end',
            stepId: stepRecord.id,
            toolCallId: toolCallRecord.id,
            output: toolOutput,
          });

          await prisma.agentStep.update({
            where: { id: stepRecord.id },
            data: { status: 'COMPLETED' },
          });

          messages.push({ role: 'assistant', content: responseText });
          messages.push({
            role: 'user',
            content: `Tool "${toolName}" executed. Observation Output:\n${toolOutput}\n\nProceed to next step or output final answer if goal achieved.`,
          });

          currentStep++;
        } else if (finalAnswerMatch) {
          finalResult = finalAnswerMatch[1].trim();
          
          await prisma.agentStep.update({
            where: { id: stepRecord.id },
            data: { status: 'COMPLETED' },
          });

          isDone = true;
        } else {
          finalResult = responseText;
          
          await prisma.agentStep.update({
            where: { id: stepRecord.id },
            data: { status: 'COMPLETED' },
          });

          isDone = true;
        }
      }

      const finalStatus = isDone ? 'COMPLETED' : 'FAILED';
      await prisma.agentRun.update({
        where: { id: runId },
        data: { status: finalStatus },
      });

      agentEvents.emit(`run:${runId}`, {
        event: 'done',
        status: finalStatus,
        result: finalResult,
      });

      logger.info(`AgentRun ${runId} completed with status ${finalStatus}`);
    } catch (error: any) {
      logger.error(`Error in PlannerService for run ${runId}:`, error);
      await prisma.agentRun.update({
        where: { id: runId },
        data: { status: 'FAILED' },
      });
      agentEvents.emit(`run:${runId}`, { event: 'error', message: error.message });
    }
  }
}
