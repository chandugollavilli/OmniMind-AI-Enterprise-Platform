import { logger } from '../../utils/logger';
import { prisma } from '../../services/db.service';
import { calculatorTool } from './tools/calculator.tool';
import { vectorSearchTool } from './tools/vectorSearch.tool';
import { fileReaderTool } from './tools/fileReader.tool';
import { webSearchTool } from './tools/webSearch.tool';
import { textSummarizerTool } from './tools/textSummarizer.tool';
import { reasoningTool } from './tools/reasoning.tool';

export interface Tool {
  name: string;
  description: string;
  inputSchema: any;
  outputSchema: any;
  version: string;
  healthStatus: 'HEALTHY' | 'UNHEALTHY';
  execute(args: any, context: { userId: string }): Promise<string>;
}

export class RegistryService {
  private static registeredTools = new Map<string, Tool>();

  static init() {
    this.registerTool(calculatorTool);
    this.registerTool(vectorSearchTool);
    this.registerTool(fileReaderTool);
    this.registerTool(webSearchTool);
    this.registerTool(textSummarizerTool);
    this.registerTool(reasoningTool);
  }

  static registerTool(tool: Tool) {
    this.registeredTools.set(tool.name, tool);
    logger.info(`Registered dynamic tool: ${tool.name} (v${tool.version})`);
  }

  static getTool(name: string): Tool | undefined {
    // Lazy init if empty
    if (this.registeredTools.size === 0) {
      this.init();
    }
    return this.registeredTools.get(name);
  }

  static getAllTools(): Tool[] {
    if (this.registeredTools.size === 0) {
      this.init();
    }
    return Array.from(this.registeredTools.values());
  }

  static async syncToDatabase() {
    try {
      const tools = this.getAllTools();
      logger.info(`Syncing ${tools.length} dynamic tools to SQLite Database...`);

      for (const tool of tools) {
        await prisma.toolRegistry.upsert({
          where: { name: tool.name },
          update: {
            description: tool.description,
            inputSchema: JSON.stringify(tool.inputSchema),
            version: tool.version,
            status: tool.healthStatus,
          },
          create: {
            name: tool.name,
            description: tool.description,
            inputSchema: JSON.stringify(tool.inputSchema),
            version: tool.version,
            status: tool.healthStatus,
          },
        });
      }
      logger.info('Database ToolRegistry sync completed successfully.');
    } catch (err) {
      logger.error('Failed to sync ToolRegistry to database:', err);
    }
  }
}
