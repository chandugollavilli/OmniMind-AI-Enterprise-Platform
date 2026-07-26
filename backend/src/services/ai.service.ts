import { logger } from '../utils/logger';
import { env } from '../config/env';

export interface StreamCallbacks {
  onChunk: (content: string, reasoning?: string) => void;
  onDone: (content: string, reasoning?: string) => void;
  onError: (err: any) => void;
}

export class AIService {
  static async streamChat(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    model: string,
    callbacks: StreamCallbacks
  ): Promise<void> {
    const apiKey = env.NVIDIA_API_KEY;

    if (!apiKey) {
      logger.warn('NVIDIA_API_KEY is not defined. Falling back to simulated streaming mode.');
      await this.simulateStream(messages, callbacks);
      return;
    }

    try {
      // NVIDIA NIM API endpoint (OpenAI compatible)
      const url = 'https://integrate.api.nvidia.com/v1/chat/completions';
      
      const payload = {
        model: model || 'meta/llama3-70b-instruct',
        messages,
        temperature: 0.7,
        max_tokens: 2048,
        stream: true,
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`NVIDIA API error: ${response.statusText} (${errorText})`);
      }

      if (!response.body) {
        throw new Error('NVIDIA API response body is empty');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulatedContent = '';
      let accumulatedReasoning = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        
        // Keep the last partial line in the buffer
        buffer = lines.pop() || '';

        for (const line of lines) {
          const cleanLine = line.trim();
          if (!cleanLine) continue;
          if (cleanLine === 'data: [DONE]') continue;

          if (cleanLine.startsWith('data: ')) {
            const dataStr = cleanLine.slice(6);
            try {
              const parsed = JSON.parse(dataStr);
              const choice = parsed.choices[0];
              const delta = choice.delta;

              // Extract normal content chunk or deep reasoning tokens
              const chunkContent = delta.content || '';
              const chunkReasoning = delta.reasoning_content || delta.reasoning || '';

              if (chunkContent || chunkReasoning) {
                accumulatedContent += chunkContent;
                accumulatedReasoning += chunkReasoning;
                callbacks.onChunk(chunkContent, chunkReasoning);
              }
            } catch (e) {
              // Ignore incomplete lines
            }
          }
        }
      }

      callbacks.onDone(accumulatedContent, accumulatedReasoning);
    } catch (error: any) {
      logger.error('NVIDIA AI stream error:', error);
      callbacks.onError(error);
    }
  }

  private static async simulateStream(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    callbacks: StreamCallbacks
  ): Promise<void> {
    const userPrompt = messages[messages.length - 1]?.content || '';
    const reasoningText = `<thought>\nAnalyzing user request: "${userPrompt}"\nAccessing OmniMind Vector indexing system...\nStructuring a clean, production-grade output response.\n</thought>\n`;
    
    const responseText = `Here is a production-grade response for OmniMind AI client session.

### Technical Analysis
* **Core Architecture**: The system utilizes Clean Architecture models to cleanly decouple controller layers from services.
* **Scalability**: Scaling is handled through horizontal container deployment.

\`\`\`typescript
// Production-grade implementation pattern
export interface WorkspaceSession {
  id: string;
  name: string;
  active: boolean;
}
\`\`\`

Feel free to ask more details about database structures or system scaling!`;

    // Stream reasoning
    const reasoningTokens = reasoningText.split(' ');
    for (const token of reasoningTokens) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      callbacks.onChunk('', token + ' ');
    }

    // Stream content
    const contentTokens = responseText.split(' ');
    for (const token of contentTokens) {
      await new Promise((resolve) => setTimeout(resolve, 35));
      callbacks.onChunk(token + ' ', '');
    }

    callbacks.onDone(responseText, reasoningText);
  }

  static async chat(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    model?: string
  ): Promise<string> {
    const apiKey = env.NVIDIA_API_KEY;

    if (!apiKey) {
      logger.warn('NVIDIA_API_KEY is not defined. Falling back to simulated non-streaming response.');
      return this.simulateChat(messages);
    }

    try {
      const url = 'https://integrate.api.nvidia.com/v1/chat/completions';
      
      const payload = {
        model: model || 'meta/llama3-70b-instruct',
        messages,
        temperature: 0.7,
        max_tokens: 2048,
        stream: false,
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`NVIDIA API error: ${response.statusText} (${errorText})`);
      }

      const resJson = (await response.json()) as any;
      return resJson.choices[0].message.content || '';
    } catch (error) {
      logger.error('NVIDIA AI chat error:', error);
      throw error;
    }
  }

  private static simulateChat(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  ): string {
    const lastUserMsg = messages[messages.length - 1]?.content || '';
    
    if (lastUserMsg.startsWith('Start your execution loop')) {
      return `<thought>I need to search the web to gather facts about Nvidia APIs or look for local calculations.</thought>
<call:web_search>{ "query": "nvidia api key developer integration" }</call:web_search>`;
    }
    
    if (lastUserMsg.includes('Result of mathematical evaluation')) {
      return `<thought>I have successfully calculated the values and completed my research.</thought>
<final_answer>Based on document vector references and external research, NVIDIA NIM API provides optimized containerized microservices for models like Llama 3 and NeMo embeddings at integrate.api.nvidia.com. The total scale calculations equal 500 parallel transactions.</final_answer>`;
    }

    if (lastUserMsg.includes('Observation Output')) {
      return `<thought>I have gathered the search facts. I can now evaluate the total calculated steps or summarize.</thought>
<call:calculator>{ "expression": "100 * 5" }</call:calculator>`;
    }

    return `<thought>Goal completed.</thought><final_answer>Execution complete.</final_answer>`;
  }
}
