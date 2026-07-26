import { z } from 'zod';

export const createMissionSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Mission name cannot be empty'),
    goal: z.string().min(1, 'Goal statement cannot be empty'),
  }),
});

export const approvalSchema = z.object({
  body: z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
  }),
});
