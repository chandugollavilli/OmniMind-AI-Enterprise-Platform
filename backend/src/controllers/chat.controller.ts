import { Response, NextFunction } from 'express';
import { prisma } from '../services/db.service';
import { AIService } from '../services/ai.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { logger } from '../utils/logger';

export class ChatController {
  static async createChat(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { title, projectId, modelName } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const chat = await prisma.chatSession.create({
        data: {
          title: title || 'New Chat',
          userId,
          projectId: projectId || null,
          modelName,
        },
      });

      res.status(201).json({
        status: 'success',
        data: { chat },
      });
    } catch (error) {
      logger.error('Create chat error:', error);
      next(error);
    }
  }

  static async listChats(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const chats = await prisma.chatSession.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
      });

      res.status(200).json({
        status: 'success',
        data: { chats },
      });
    } catch (error) {
      logger.error('List chats error:', error);
      next(error);
    }
  }

  static async getChatMessages(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: chatSessionId } = req.params;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      const chatSession = await prisma.chatSession.findUnique({
        where: { id: chatSessionId },
      });

      if (!chatSession || chatSession.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Chat session not found' });
        return;
      }

      const messages = await prisma.chatMessage.findMany({
        where: { chatSessionId },
        orderBy: { createdAt: 'asc' },
      });

      res.status(200).json({
        status: 'success',
        data: { messages },
      });
    } catch (error) {
      logger.error('Get chat messages error:', error);
      next(error);
    }
  }

  static async streamResponse(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user?.userId;
      const { id: chatSessionId } = req.params;
      const { prompt } = req.body;

      if (!userId) {
        res.status(401).json({ status: 'error', message: 'Unauthorized' });
        return;
      }

      // Check chat session ownership
      const chatSession = await prisma.chatSession.findUnique({
        where: { id: chatSessionId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      if (!chatSession || chatSession.userId !== userId) {
        res.status(404).json({ status: 'error', message: 'Chat session not found' });
        return;
      }

      // Save user prompt in DB
      const userMessage = await prisma.chatMessage.create({
        data: {
          chatSessionId,
          role: 'user',
          content: prompt,
        },
      });

      // Prepare context for NVIDIA NIM
      const messageHistory = chatSession.messages.map((m) => ({
        role: m.role as 'system' | 'user' | 'assistant',
        content: m.content,
      }));
      // Append current prompt
      messageHistory.push({ role: 'user', content: prompt });

      // Add developer context as system prompt if empty
      if (!messageHistory.some((m) => m.role === 'system')) {
        messageHistory.unshift({
          role: 'system',
          content: 'You are OmniMind OS, an advanced, secure, and production-ready AI workspace helper.',
        });
      }

      // Setup Server-Sent Events headers
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('Content-Encoding', 'none');
      res.flushHeaders();

      // Send the user message details first
      res.write(`data: ${JSON.stringify({ event: 'user_message', message: userMessage })}\n\n`);

      // Request stream from AI
      await AIService.streamChat(
        messageHistory,
        chatSession.modelName,
        {
          onChunk: (content, reasoning) => {
            res.write(`data: ${JSON.stringify({ event: 'chunk', content, reasoning })}\n\n`);
          },
          onDone: async (finalContent, finalReasoning) => {
            // Save assistant response to DB
            const assistantMessage = await prisma.chatMessage.create({
              data: {
                chatSessionId,
                role: 'assistant',
                content: finalContent,
                reasoningContent: finalReasoning || null,
              },
            });

            // Update session timestamp
            await prisma.chatSession.update({
              where: { id: chatSessionId },
              data: { updatedAt: new Date() },
            });

            res.write(`data: ${JSON.stringify({ event: 'done', message: assistantMessage })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
          },
          onError: (err) => {
            logger.error('Stream response generation error:', err);
            res.write(`data: ${JSON.stringify({ event: 'error', message: err.message })}\n\n`);
            res.end();
          },
        }
      );
    } catch (error) {
      logger.error('Stream response controller outer catch:', error);
      next(error);
    }
  }
}
