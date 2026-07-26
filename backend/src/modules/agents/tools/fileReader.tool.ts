import { Tool } from '../registry.service';
import { prisma } from '../../../services/db.service';

export const fileReaderTool: Tool = {
  name: 'file_reader',
  description: 'Retrieve the raw chunked text contents of an indexed document.',
  inputSchema: {
    type: 'object',
    properties: {
      documentId: { type: 'string', description: 'The UUID of the document to read.' },
    },
    required: ['documentId'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      content: { type: 'string' },
    },
  },
  version: '1.0.0',
  healthStatus: 'HEALTHY',
  async execute(args: any, context: { userId: string }): Promise<string> {
    const { documentId } = args;
    const { userId } = context;

    if (!documentId) {
      return 'Error: Missing parameter "documentId"';
    }

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: { chunks: { orderBy: { chunkIndex: 'asc' }, take: 10 } },
    });

    if (!doc || doc.userId !== userId) {
      return 'Error: Document not found or unauthorized';
    }

    return `Document: ${doc.name}\nMIME: ${doc.mimeType}\n\nContents (First 10 chunks):\n` +
      doc.chunks.map(c => `[Chunk ${c.chunkIndex} (Page ${c.pageNumber || 'N/A'})]: ${c.content}`).join('\n\n');
  },
};
