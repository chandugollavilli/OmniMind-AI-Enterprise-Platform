import { prisma } from './db.service';
import { logger } from '../utils/logger';

export class AuditService {
  static async log(params: {
    userId?: string;
    action: string;
    details: any;
    ipAddress?: string;
    userAgent?: string;
  }) {
    try {
      await prisma.auditLog.create({
        data: {
          userId: params.userId || null,
          action: params.action,
          details: typeof params.details === 'object' ? JSON.stringify(params.details) : String(params.details),
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
        },
      });
      logger.info(`[Audit Log] Action: ${params.action} | User: ${params.userId || 'Anonymous'} | IP: ${params.ipAddress || 'Unknown'}`);
    } catch (error) {
      logger.error('Failed to write audit log:', error);
    }
  }
}
