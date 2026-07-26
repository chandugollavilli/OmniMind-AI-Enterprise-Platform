// Mock DOMMatrix on global namespace to satisfy PDF.js checks in Node environment
if (typeof (global as any).DOMMatrix === 'undefined') {
  (global as any).DOMMatrix = class DOMMatrix {};
}

const pdf = require('pdf-parse');
const pdfParse = typeof pdf === 'function' ? pdf : pdf.default || pdf;
import mammoth from 'mammoth';
import { logger } from '../../utils/logger';

export interface ExtractedPage {
  text: string;
  pageNumber: number;
}

export class DocumentExtractor {
  static async extract(
    buffer: Buffer,
    mimeType: string
  ): Promise<ExtractedPage[]> {
    logger.info(`Starting text extraction for mimeType: ${mimeType}`);

    if (mimeType === 'application/pdf') {
      return this.extractPDF(buffer);
    } else if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/msword'
    ) {
      return this.extractDocx(buffer);
    } else if (
      mimeType === 'text/plain' ||
      mimeType === 'text/markdown' ||
      mimeType === 'text/csv'
    ) {
      return this.extractText(buffer);
    } else {
      // Fallback for unrecognized text formats
      try {
        return this.extractText(buffer);
      } catch (err) {
        throw new Error(`Unsupported document type: ${mimeType}`);
      }
    }
  }

  private static async extractPDF(buffer: Buffer): Promise<ExtractedPage[]> {
    try {
      const pages: ExtractedPage[] = [];
      
      const customOptions = {
        pagerender: async (pageData: any) => {
          const textContent = await pageData.getTextContent();
          let lastY = null;
          let text = '';
          for (const item of textContent.items) {
            if (lastY === item.transform[5] || lastY === null) {
              text += item.str;
            } else {
              text += '\n' + item.str;
            }
            lastY = item.transform[5];
          }
          pages.push({
            text,
            pageNumber: pageData.pageIndex + 1,
          });
          return text;
        }
      };

      await pdfParse(buffer, customOptions);
      return pages.sort((a, b) => a.pageNumber - b.pageNumber);
    } catch (error) {
      logger.error('PDF extraction failed:', error);
      throw new Error('Failed to parse PDF document');
    }
  }

  private static async extractDocx(buffer: Buffer): Promise<ExtractedPage[]> {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return [{ text: result.value, pageNumber: 1 }];
    } catch (error) {
      logger.error('DOCX extraction failed:', error);
      throw new Error('Failed to parse DOCX document');
    }
  }

  private static async extractText(buffer: Buffer): Promise<ExtractedPage[]> {
    try {
      const text = buffer.toString('utf-8');
      return [{ text, pageNumber: 1 }];
    } catch (error) {
      logger.error('Text extraction failed:', error);
      throw new Error('Failed to parse text document');
    }
  }
}
