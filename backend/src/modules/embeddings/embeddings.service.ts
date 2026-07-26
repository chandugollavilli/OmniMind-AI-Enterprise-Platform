import { env } from '../../config/env';
import { logger } from '../../utils/logger';

export class EmbeddingService {
  static async getEmbeddings(
    texts: string[],
    inputType: 'query' | 'passage' = 'passage'
  ): Promise<number[][]> {
    const apiKey = env.NVIDIA_API_KEY;

    if (!apiKey) {
      logger.warn('NVIDIA_API_KEY is not defined. Falling back to local deterministic mock embeddings.');
      return texts.map((t) => this.generateMockVector(t));
    }

    try {
      const response = await fetch('https://integrate.api.nvidia.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          input: texts,
          model: 'nvidia/embeddings-nv-embed-qa-4',
          input_type: inputType,
          encoding_format: 'float',
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`NVIDIA Embeddings API error: ${response.statusText} (${text})`);
      }

      const resJson = (await response.json()) as any;
      return resJson.data.map((item: any) => item.embedding);
    } catch (error) {
      logger.error('Failed to retrieve embeddings from NVIDIA NIM, using mock fallback:', error);
      return texts.map((t) => this.generateMockVector(t));
    }
  }

  // Generates a deterministic L2-normalized 1536-dimensional mock vector based on string contents
  private static generateMockVector(text: string): number[] {
    const dims = 1536;
    const vector = new Array(dims).fill(0);
    const words = text.toLowerCase().split(/\W+/).filter(Boolean);
    
    for (let i = 0; i < dims; i++) {
      let sum = 0.01;
      if (words.length > 0) {
        for (const word of words) {
          let hash = 0;
          const key = word + i.toString();
          for (let c = 0; c < key.length; c++) {
            hash = (hash << 5) - hash + key.charCodeAt(c);
            hash |= 0;
          }
          sum += Math.sin(hash) / words.length;
        }
      } else {
        sum += Math.sin(i) * 0.1;
      }
      vector[i] = sum;
    }

    // L2 normalization
    let normSq = 0;
    for (let j = 0; j < dims; j++) {
      normSq += vector[j] * vector[j];
    }
    const norm = Math.sqrt(normSq);
    
    return vector.map((v) => (norm > 0 ? v / norm : 0));
  }
}
