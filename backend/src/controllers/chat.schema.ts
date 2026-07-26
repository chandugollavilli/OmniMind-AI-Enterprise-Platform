import { z } from 'zod';

export const createChatSchema = z.object({
  body: z.object({
    title: z.string().min(1, 'Title must not be empty').optional(),
    projectId: z.string().uuid('Invalid Project ID').optional(),
    modelName: z.string().min(1, 'Model name is required'),
  }),
});

export const streamPromptSchema = z.object({
  body: z.object({
    prompt: z.string().min(1, 'Prompt cannot be empty'),
    modelName: z.string().optional(),
  }),
});
