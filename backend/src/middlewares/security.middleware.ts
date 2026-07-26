import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * OWASP ASVS Compliant Security Headers Middleware
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Prevent MIME-sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent Clickjacking
  res.setHeader('X-Frame-Options', 'DENY');

  // Enable XSS Filter
  res.setHeader('X-XSS-Protection', '1; mode=block');

  // HTTP Strict Transport Security (HSTS)
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

  // Content Security Policy (CSP)
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' ws: wss:;"
  );

  // Referrer Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions Policy
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

  next();
}

/**
 * Prompt Injection & Guardrails Scanning Hook
 */
export function promptInjectionGuard(req: Request, res: Response, next: NextFunction) {
  if (req.body && (req.body.prompt || req.body.goal || req.body.message)) {
    const text: string = req.body.prompt || req.body.goal || req.body.message || '';

    // OWASP LLM 01: Prompt Injection Heuristics
    const injectionPatterns = [
      /ignore\s+(all\s+)?previous\s+instructions/i,
      /disregard\s+(all\s+)?prior\s+prompts/i,
      /you\s+are\s+now\s+in\s+DAN\s+mode/i,
      /bypass\s+safety\s+filters/i,
      /<script[\s\S]*?>[\s\S]*?<\/script>/i,
    ];

    for (const pattern of injectionPatterns) {
      if (pattern.test(text)) {
        logger.warn(`🚨 Prompt Injection Attempt Flagged from IP: ${req.ip} - Match: ${pattern}`);
        res.status(400).json({
          status: 'error',
          code: 'PROMPT_INJECTION_DETECTED',
          message: 'Security Guardrail: Input contains disallowed override prompts or unsafe instructions.',
        });
        return;
      }
    }
  }
  next();
}

/**
 * PII Sanitization Helper
 */
export function sanitizePII(text: string): string {
  if (!text) return text;
  // Mask Credit Card Numbers
  let clean = text.replace(/\b(?:\d[ -]*?){13,16}\b/g, '[REDACTED_CREDIT_CARD]');
  // Mask Social Security Numbers
  clean = clean.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED_SSN]');
  return clean;
}

/**
 * Anti-CSRF Token Checker for state-mutating requests
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const csrfHeader = req.headers['x-csrf-token'];
  // If request originates from browser cookie auth, verify token presence
  if (req.cookies && req.cookies.refreshToken && !csrfHeader) {
    logger.warn(`CSRF Violation: Missing X-CSRF-Token header on ${req.method} ${req.path}`);
    res.status(403).json({ status: 'error', message: 'CSRF token missing or invalid.' });
    return;
  }
  next();
}
