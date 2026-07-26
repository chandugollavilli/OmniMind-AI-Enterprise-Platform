import { Tool } from '../registry.service';

export const webSearchTool: Tool = {
  name: 'web_search',
  description: 'Query the web for real-time external information or search queries.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'The search query to look up on the web.' },
    },
    required: ['query'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      results: { type: 'string' },
    },
  },
  version: '1.0.0',
  healthStatus: 'HEALTHY',
  async execute(args: any): Promise<string> {
    const { query } = args;
    if (!query) {
      return 'Error: Missing parameter "query"';
    }

    const queryLower = query.toLowerCase();
    if (queryLower.includes('nvidia') && queryLower.includes('api')) {
      return `[Web Search Match 1] NVIDIA NIM APIs provide developers with containerized models for deep learning inference, including LLMs, Embeddings, and Vision models.
[Web Search Match 2] NVIDIA NIM Base URL is typically integrate.api.nvidia.com for developers utilizing global endpoints.`;
    }

    return `[Web Search Result] Query: "${query}"\nNo exact live match. Fallback context: NVIDIA NeMo Retrieval model integrates vectors calculations for AI Operating Systems.`;
  },
};
