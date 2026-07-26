import { z } from 'zod';

export const createAgentSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Agent name cannot be empty'),
    type: z.string().min(1, 'Agent type cannot be empty'),
    systemPrompt: z.string().min(1, 'System prompt instructions cannot be empty'),
  }),
});

export const runAgentSchema = z.object({
  body: z.object({
    agentId: z.string().uuid('Invalid Agent ID'),
    goal: z.string().min(1, 'Goal statement cannot be empty'),
  }),
});

export const createWorkflowTemplateSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Workflow name cannot be empty'),
    description: z.string().min(1, 'Description cannot be empty'),
    steps: z.array(
      z.object({
        agentId: z.string().uuid('Invalid Agent ID'),
        goal: z.string().min(1, 'Step goal statement cannot be empty'),
      })
    ).min(1, 'Workflow must have at least one step'),
  }),
});

export const runWorkflowSchema = z.object({
  body: z.object({
    templateId: z.string().uuid('Invalid Template ID'),
  }),
});
