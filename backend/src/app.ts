import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import apiRouter from './routes/api.routes';
import { env } from './config/env';
import { logger } from './utils/logger';
import { securityHeaders, promptInjectionGuard, csrfProtection } from './middlewares/security.middleware';
import { correlationAndLogging, getHealthStatus, getReadinessProbe, getLivenessProbe, getMetrics } from './middlewares/observability.middleware';

const app = express();

// Security Headers & Observability Tracing
app.use(helmet());
app.use(securityHeaders);
app.use(correlationAndLogging);

// CORS Policy Configuration
app.use(
  cors({
    origin: [env.FRONTEND_URL],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID', 'X-CSRF-Token', 'X-Tenant-ID'],
  })
);

// Body Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Prompt Injection Guardrails & Anti-CSRF
app.use(promptInjectionGuard);
app.use(csrfProtection);

// Rate Limiting (15 minutes window, max 10000 requests for development/testing)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10000,
  message: {
    status: 'error',
    message: 'Too many requests from this IP, please try again after 15 minutes',
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Probes & Observability Endpoints
app.get('/health', getHealthStatus);
app.get('/readiness', getReadinessProbe);
app.get('/liveness', getLivenessProbe);
app.get('/metrics', getMetrics);

// API Routes mounting
app.use('/api/v1', apiRouter);

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled error occurred:', err);

  const status = err.status || 500;
  const message = err.message || 'Internal Server Error';

  res.status(status).json({
    status: 'error',
    message,
    stack: env.NODE_ENV === 'development' ? err.stack : undefined,
  });
});

export default app;
