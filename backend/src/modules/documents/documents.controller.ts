import { Response, NextFunction } from 'express';
import { prisma } from '../../services/db.service';
import { DiskStorage } from '../storage/disk.storage';
import { indexerWorker } from '../workers/indexer.worker';
import { SearchService } from '../search/search.service';
import { AIService } from '../../services/ai.service';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { AuditService } from '../../services/audit.service';
import { logger } from '../../utils/logger';

export class DocumentsController {
  static async uploadDocument(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const file = req.file;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      if (!file) {
        res.status(400).json({ status: 'error', message: 'No file uploaded' });
        return;
      }

      // Validate maximum file size (15MB limit)
      const maxFileSize = 15 * 1024 * 1024;
      if (file.size > maxFileSize) {
        res.status(400).json({ status: 'error', message: 'File size exceeds 15MB limit' });
        return;
      }

      // Validate MIME types (PDF, Word, TXT, CSV, MD)
      const allowedMimes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'text/plain',
        'text/markdown',
        'text/csv',
      ];
      if (!allowedMimes.includes(file.mimetype)) {
        res.status(400).json({ status: 'error', message: 'Unsupported file type format' });
        return;
      }

      // Save file buffer to local uploads directory
      const filePath = await DiskStorage.saveFile(file.originalname, file.buffer);

      // Create database Document entry
      const document = await prisma.document.create({
        data: {
          name: file.originalname,
          filePath,
          fileSize: file.size,
          mimeType: file.mimetype,
          userId,
          status: 'UPLOADED',
        },
      });

      // Pass job details to indexer queue worker
      indexerWorker.addJob(document.id, file.buffer);

      await AuditService.log({
        userId,
        action: 'DOCUMENT_UPLOADED',
        details: { documentId: document.id, name: file.originalname },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(201).json({
        status: 'success',
        message: 'Document uploaded successfully, indexing started in background',
        data: { document },
      });
    } catch (error) {
      logger.error('Upload document error:', error);
      next(error);
    }
  }

  static async listDocuments(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const documents = await prisma.document.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json({
        status: 'success',
        data: { documents },
      });
    } catch (error) {
      logger.error('List documents error:', error);
      next(error);
    }
  }

  static async getDocumentDetails(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const document = await prisma.document.findUnique({
        where: { id },
        include: {
          chunks: {
            orderBy: { chunkIndex: 'asc' },
            select: { id: true, pageNumber: true, chunkIndex: true, content: true },
          },
        },
      });

      if (!document || document.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Document not found' });
        return;
      }

      res.status(200).json({
        status: 'success',
        data: { document },
      });
    } catch (error) {
      logger.error('Get document details error:', error);
      next(error);
    }
  }

  static async deleteDocument(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const document = await prisma.document.findUnique({
        where: { id },
      });

      if (!document || document.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Document not found' });
        return;
      }

      // Delete file from disk
      await DiskStorage.deleteFile(document.filePath);

      // Delete document from DB (cascade deletes chunks and embeddings)
      await prisma.document.delete({
        where: { id },
      });

      await AuditService.log({
        userId,
        action: 'DOCUMENT_DELETED',
        details: { documentId: id, name: document.name },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.status(200).json({
        status: 'success',
        message: 'Document deleted successfully',
      });
    } catch (error) {
      logger.error('Delete document error:', error);
      next(error);
    }
  }

  static async chatDocuments(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { prompt, documentIds } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      // Enforce authorization checks
      const userDocs = await prisma.document.findMany({
        where: {
          id: { in: documentIds },
          userId,
        },
        select: { id: true },
      });

      if (userDocs.length !== documentIds.length) {
        res.status(403).json({ status: 'error', message: 'Unauthorized document access' });
        return;
      }

      // 1. Perform Hybrid Vector Search
      const searchResults = await SearchService.search(prompt, documentIds, 4);

      // 2. Format grounding context references
      let contextContent = '';
      searchResults.forEach((r, idx) => {
        const citationNumber = idx + 1;
        contextContent += `[${citationNumber}] Document: ${r.documentName} | Page: ${r.pageNumber || 'N/A'}\nExcerpt: ${r.content}\n\n`;
      });

      const systemPrompt = `You are OmniMind OS, an advanced document intelligence assistant.
Your goal is to answer the user's question using ONLY the context provided below from their uploaded files.
Keep your answer detailed, professional, and well-structured.
You MUST cite your sources! Whenever you state a fact derived from a source block, append a bracketed citation tag linking to the source index (e.g. [1], [2]).
If the provided context does not contain the answer to the question, state politely that you cannot find the answer in the uploaded files.

Relevant Document Context:
${contextContent}`;

      const messageHistory = [
        { role: 'system' as const, content: systemPrompt },
        { role: 'user' as const, content: prompt },
      ];

      // 3. Set SSE streaming headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Content-Encoding', 'none');
      res.flushHeaders();

      // Return citations index array first
      res.write(`data: ${JSON.stringify({ event: 'citations', citations: searchResults.map((r, idx) => ({
        index: idx + 1,
        documentName: r.documentName,
        documentId: r.documentId,
        pageNumber: r.pageNumber,
        excerpt: r.content,
      })) })}\n\n`);

      // 4. Stream response tokens from LLM
      await AIService.streamChat(
        messageHistory,
        'meta/llama3-70b-instruct',
        {
          onChunk: (content, reasoning) => {
            res.write(`data: ${JSON.stringify({ event: 'chunk', content, reasoning })}\n\n`);
          },
          onDone: async (finalContent, finalReasoning) => {
            res.write(`data: ${JSON.stringify({ event: 'done', content: finalContent, reasoning: finalReasoning })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
          },
          onError: (err) => {
            logger.error('Document intelligence chat stream error:', err);
            res.write(`data: ${JSON.stringify({ event: 'error', message: err.message })}\n\n`);
            res.end();
          },
        }
      );
    } catch (error) {
      logger.error('Chat documents outer catch error:', error);
      next(error);
    }
  }
}
