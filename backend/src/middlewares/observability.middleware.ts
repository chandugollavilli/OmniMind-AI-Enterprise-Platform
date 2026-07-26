import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger';
import { prisma } from '../services/db.service';
import { redisManager } from '../config/redis';

export interface ObservabilityRequest extends Request {
  correlationId?: string;
  startTime?: number;
}

// In-Memory Prometheus Metrics Counter Storage
class PrometheusMetrics {
  private static instance: PrometheusMetrics;
  public httpRequestsTotal: Map<string, number> = new Map();
  public llmTokensConsumed = 0;
  public totalRAGQueries = 0;

  public static getInstance(): PrometheusMetrics {
    if (!PrometheusMetrics.instance) {
      PrometheusMetrics.instance = new PrometheusMetrics();
    }
    return PrometheusMetrics.instance;
  }

  public recordRequest(method: string, route: string, status: number) {
    const key = `${method}:${route}:${status}`;
    const current = this.httpRequestsTotal.get(key) || 0;
    this.httpRequestsTotal.set(key, current + 1);
  }

  public getMetricsFormatted(): string {
    let output = '# HELP omnimind_http_requests_total Total number of HTTP requests\n';
    output += '# TYPE omnimind_http_requests_total counter\n';
    for (const [key, count] of this.httpRequestsTotal.entries()) {
      const [method, route, status] = key.split(':');
      output += `omnimind_http_requests_total{method="${method}",route="${route}",status="${status}"} ${count}\n`;
    }
    output += `\n# HELP omnimind_llm_tokens_consumed_total Total tokens processed\n`;
    output += `omnimind_llm_tokens_consumed_total ${this.llmTokensConsumed}\n`;
    output += `\n# HELP omnimind_rag_queries_total Total RAG searches executed\n`;
    output += `omnimind_rag_queries_total ${this.totalRAGQueries}\n`;
    return output;
  }
}

export const metricsCollector = PrometheusMetrics.getInstance();

/**
 * Correlation ID & Structured Logging Middleware
 */
export function correlationAndLogging(req: ObservabilityRequest, res: Response, next: NextFunction) {
  const correlationId = (req.headers['x-correlation-id'] as string) || crypto.randomUUID();
  req.correlationId = correlationId;
  req.startTime = Date.now();

  res.setHeader('X-Correlation-ID', correlationId);

  res.on('finish', () => {
    const durationMs = Date.now() - (req.startTime || Date.now());
    metricsCollector.recordRequest(req.method, req.path, res.statusCode);

    const logPayload = {
      timestamp: new Date().toISOString(),
      correlationId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    };

    logger.info(`HTTP ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms [CID: ${correlationId}]`);
  });

  next();
}

/**
 * Health, Readiness, and Liveness Probe Handlers
 */
export async function getHealthStatus(req: Request, res: Response) {
  let dbStatus = 'HEALTHY';
  let redisStatus = 'HEALTHY';

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    dbStatus = 'UNHEALTHY';
  }

  const redisVal = await redisManager.get('health_ping');
  if (redisVal === null) {
    await redisManager.set('health_ping', 'pong', 60);
  }

  const systemStatus = dbStatus === 'HEALTHY' ? 'healthy' : 'degraded';

  res.status(systemStatus === 'healthy' ? 200 : 503).json({
    status: systemStatus,
    version: '1.0.0-RC1',
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
      redis: redisStatus,
      queueWorker: 'RUNNING',
    },
    uptimeSeconds: process.uptime(),
  });
}

export function getReadinessProbe(req: Request, res: Response) {
  res.status(200).json({ status: 'READY', timestamp: new Date().toISOString() });
}

export function getLivenessProbe(req: Request, res: Response) {
  res.status(200).json({ status: 'ALIVE', timestamp: new Date().toISOString() });
}

export function getMetrics(req: Request, res: Response) {
  res.setHeader('Content-Type', 'text/plain; version=0.0.4');
  res.status(200).send(metricsCollector.getMetricsFormatted());
}
