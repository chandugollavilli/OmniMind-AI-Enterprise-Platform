import { Tool } from '../registry.service';
import { SearchService } from '../../search/search.service';
import { prisma } from '../../../services/db.service';

export const vectorSearchTool: Tool = {
  name: 'vector_search',
  description: 'Perform a semantic vector search over uploaded document content to find relevant facts.',
  inputSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'The search query or fact to look up.' },
      documentIds: { type: 'array', description: 'Array of Document UUIDs to search within.' },
    },
    required: ['query', 'documentIds'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      matches: { type: 'string' },
    },
  },
  version: '1.0.0',
  healthStatus: 'HEALTHY',
  async execute(args: any, context: { userId: string }): Promise<string> {
    const { query, documentIds } = args;
    const { userId } = context;

    if (!query || !documentIds) {
      return 'Error: Missing parameters "query" or "documentIds"';
    }

    const docsCount = await prisma.document.count({
      where: { id: { in: documentIds }, userId },
    });
    if (docsCount !== documentIds.length) {
      return 'Error: Unauthorized document access or invalid document ID';
    }

    const results = await SearchService.search(query, documentIds, 3);
    if (results.length === 0) {
      return 'No relevant document matches found for this query.';
    }
    return results
      .map((r, i) => `[Match ${i + 1}] Doc: ${r.documentName} | Page: ${r.pageNumber || 'N/A'}\nExcerpt: ${r.content}`)
      .join('\n\n');
  },
};
