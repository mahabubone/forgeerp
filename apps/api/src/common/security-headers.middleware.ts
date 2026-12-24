import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function securityHeaders({
  production,
  allowInlineScripts = false,
}: {
  production: boolean;
  allowInlineScripts?: boolean;
}): Record<string, string> {
  const csp = [
    "default-src 'self'",
    allowInlineScripts ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(production ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    ...(production ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
  };
}

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  private readonly headers = securityHeaders({ production: process.env.NODE_ENV === 'production' });
  private readonly docsHeaders = securityHeaders({
    production: process.env.NODE_ENV === 'production',
    allowInlineScripts: true,
  });

  use(req: Request, res: Response, next: NextFunction) {
    res.removeHeader('X-Powered-By');
    const headers = req.path.startsWith('/api/docs') ? this.docsHeaders : this.headers;
    for (const [name, value] of Object.entries(headers)) {
      res.setHeader(name, value);
    }
    next();
  }
}
