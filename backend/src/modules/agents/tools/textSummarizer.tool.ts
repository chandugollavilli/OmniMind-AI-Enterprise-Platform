import { Tool } from '../registry.service';

export const textSummarizerTool: Tool = {
  name: 'text_summarizer',
  description: 'Summarize a long passage of text into a concise set of key points.',
  inputSchema: {
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The long text content to summarize.' },
    },
    required: ['text'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      summary: { type: 'string' },
    },
  },
  version: '1.0.0',
  healthStatus: 'HEALTHY',
  async execute(args: any): Promise<string> {
    const { text } = args;
    if (!text) {
      return 'Error: Missing parameter "text"';
    }

    if (text.length < 150) {
      return `Summary: ${text}`;
    }

    const lines = text.split(/[.!\n]/).filter((l: string) => l.trim().length > 10);
    const bullets = lines.slice(0, 3).map((l: string) => `* ${l.trim()}`).join('\n');
    return `Summary of text:\n${bullets}`;
  },
};
