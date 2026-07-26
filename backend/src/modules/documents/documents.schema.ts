import { z } from 'zod';

export const getDocumentSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid Document ID'),
  }),
});

export const deleteDocumentSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid Document ID'),
  }),
});

export const chatDocumentsSchema = z.object({
  body: z.object({
    prompt: z.string().min(1, 'Prompt cannot be empty'),
    documentIds: z.array(z.string().uuid('Invalid Document ID')).min(1, 'At least one document must be selected'),
  }),
});
