export interface DocumentChunkInput {
  content: string;
  pageNumber: number | null;
  chunkIndex: number;
}

export class TextChunker {
  static chunkPages(
    pages: { text: string; pageNumber: number }[],
    chunkSize: number = 800,
    overlap: number = 200
  ): DocumentChunkInput[] {
    const chunks: DocumentChunkInput[] = [];
    let globalIndex = 0;

    for (const page of pages) {
      // Normalize whitespace
      const text = page.text.replace(/\s+/g, ' ').trim();
      if (!text) continue;

      if (text.length <= chunkSize) {
        chunks.push({
          content: text,
          pageNumber: page.pageNumber,
          chunkIndex: globalIndex++,
        });
        continue;
      }

      let start = 0;
      while (start < text.length) {
        let end = start + chunkSize;
        
        // Avoid splitting words if possible by finding the last space before the limit
        if (end < text.length) {
          const lastSpace = text.lastIndexOf(' ', end);
          if (lastSpace > start + chunkSize / 2) {
            end = lastSpace;
          }
        }

        const chunkText = text.substring(start, end).trim();
        if (chunkText.length > 30) { // Filter out empty or tiny chunks
          chunks.push({
            content: chunkText,
            pageNumber: page.pageNumber,
            chunkIndex: globalIndex++,
          });
        }

        start = end - overlap;
        
        // Prevent infinite loops or redundant trailing sweeps
        if (start >= text.length - overlap || end >= text.length) {
          break;
        }
      }
    }

    return chunks;
  }
}
