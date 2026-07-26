import { Tool } from '../registry.service';

export const calculatorTool: Tool = {
  name: 'calculator',
  description: 'Safely evaluate mathematical expressions (e.g. "125 * 45" or "sqrt(144)").',
  inputSchema: {
    type: 'object',
    properties: {
      expression: { type: 'string', description: 'The mathematical expression to evaluate.' },
    },
    required: ['expression'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      result: { type: 'string' },
    },
  },
  version: '1.0.0',
  healthStatus: 'HEALTHY',
  async execute(args: any): Promise<string> {
    const { expression } = args;
    if (!expression) {
      return 'Error: Missing parameter "expression"';
    }
    
    const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, '');
    try {
      const result = new Function(`return (${sanitized});`)();
      return `Result of mathematical evaluation "${expression}": ${result}`;
    } catch (err) {
      return `Error: Failed to evaluate expression "${expression}". Ensure mathematical format.`;
    }
  },
};
