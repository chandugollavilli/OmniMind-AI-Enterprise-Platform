import { AIService } from '../../services/ai.service';
import { logger } from '../../utils/logger';

export interface PlannedStep {
  title: string;
  description: string;
  type: 'RESEARCH' | 'ANALYSIS' | 'CODING' | 'WRITING' | 'PLANNING' | 'REVIEW';
  requiresApproval: boolean;
}

export class MissionPlannerService {
  static async plan(goal: string): Promise<PlannedStep[]> {
    try {
      const systemPrompt = `You are the OmniMind AI Employee Mission Planner. Decompose the user's high-level goal into a series of structured steps. Each step MUST fit one of these types: RESEARCH, ANALYSIS, CODING, WRITING, PLANNING, REVIEW.
You can include human approval check gates by setting "requiresApproval": true on sensitive steps.

Output format MUST be a valid JSON array of objects with fields:
- "title": string
- "description": string
- "type": "RESEARCH" | "ANALYSIS" | "CODING" | "WRITING" | "PLANNING" | "REVIEW"
- "requiresApproval": boolean

Do not wrap in markdown tags. Output JSON only.`;

      const responseText = await AIService.chat([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Decompose goal: "${goal}"` }
      ], 'meta/llama3-70b-instruct');

      logger.info(`Mission Planner LLM Output: ${responseText}`);
      
      try {
        const cleaned = responseText.replace(/```json|```/g, '').trim();
        const steps = JSON.parse(cleaned) as PlannedStep[];
        if (Array.isArray(steps) && steps.length > 0) {
          return steps;
        }
      } catch (err) {
        logger.error('Failed to parse planned steps JSON from LLM response, falling back to seed templates.');
      }

      return this.getFallbackPlan(goal);
    } catch (error) {
      logger.error('Error planning mission steps:', error);
      return this.getFallbackPlan(goal);
    }
  }

  private static getFallbackPlan(goal: string): PlannedStep[] {
    const goalLower = goal.toLowerCase();
    
    if (goalLower.includes('nvidia') || goalLower.includes('api')) {
      return [
        {
          title: 'Research NVIDIA NIM APIs',
          description: 'Search documentation for endpoints, parameters, container deployment details, and compatibility guidelines.',
          type: 'RESEARCH',
          requiresApproval: false,
        },
        {
          title: 'Analyze API Requirements',
          description: 'Evaluate transaction latency, token counts, scale computed parameters, and constraints.',
          type: 'ANALYSIS',
          requiresApproval: false,
        },
        {
          title: 'Draft API Integration Code',
          description: 'Write complete node script modules utilizing NeMo embeddings endpoints.',
          type: 'CODING',
          requiresApproval: true,
        },
        {
          title: 'Compile Final Report',
          description: 'Summarize research findings, API code blocks, and scale charts in a PDF deliverable document.',
          type: 'WRITING',
          requiresApproval: true,
        },
      ];
    }

    if (goalLower.includes('contract') || goalLower.includes('clause')) {
      return [
        {
          title: 'Read Contract Documents',
          description: 'Perform vector search across uploaded pdf contracts to extract key clauses.',
          type: 'RESEARCH',
          requiresApproval: false,
        },
        {
          title: 'Risk Clause Analysis',
          description: 'Inspect extracted clauses for liability caps, indemnification loops, and termination parameters.',
          type: 'ANALYSIS',
          requiresApproval: false,
        },
        {
          title: 'Generate Action Plan',
          description: 'Write final risk summary assessment, actionable corrections checklist, and save DOCX file.',
          type: 'WRITING',
          requiresApproval: true,
        },
      ];
    }

    return [
      {
        title: 'Initial Goal Research',
        description: `Perform vector search and gather contexts related to: "${goal}".`,
        type: 'RESEARCH',
        requiresApproval: false,
      },
      {
        title: 'Strategic Analysis',
        description: 'Deduce variables, structures, and architectural milestones.',
        type: 'ANALYSIS',
        requiresApproval: false,
      },
      {
        title: 'Deliverable Generation',
        description: 'Summarize all outcomes in a downloadable report.',
        type: 'WRITING',
        requiresApproval: true,
      },
    ];
  }
}
