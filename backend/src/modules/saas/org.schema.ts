import { z } from 'zod';

export const createOrgSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Organization name cannot be empty'),
    slug: z.string().min(1, 'Slug cannot be empty').regex(/^[a-z0-9-]+$/, 'Slug must be alphanumeric and contain dashes only'),
  }),
});

export const createKeySchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Key name cannot be empty'),
    expiresDays: z.number().optional(),
  }),
});
