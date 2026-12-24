import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * In-memory fixed-window limiter suitable for a single-instance monolith demo.
 * State is per process and does not require Redis; document this limitation for
 * multi-replica deployments.
 */
export class RateLimiter {
  private readonly buckets = new Map<string, { count: number; windowStart: number }>();

  check(
    key: string,
    limit: number,
    windowMs: number,
    now = new Date(),
  ): RateLimitResult {
    const time = now.getTime();
    const existing = this.buckets.get(key);
    if (!existing || time - existing.windowStart >= windowMs) {
      this.buckets.set(key, { count: 1, windowStart: time });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    existing.count += 1;
    if (existing.count > limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.windowStart + windowMs - time) / 1000)),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

const DEMO_START_LIMIT = 10;
const DEMO_START_WINDOW_MS = 15 * 60 * 1000;
const SIMULATOR_LIMIT = 60;
const SIMULATOR_WINDOW_MS = 60 * 1000;
const MUTATION_LIMIT = 240;
const MUTATION_WINDOW_MS = 60 * 1000;

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private readonly limiter = new RateLimiter();

  use(req: Request, res: Response, next: NextFunction) {
    const ip = req.ip ?? 'unknown';
    const path = req.path;
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    let limit = 0;
    let windowMs = 0;
    let bucket = '';

    if (isMutation && path.startsWith('/api/v1/demo/')) {
      limit = DEMO_START_LIMIT;
      windowMs = DEMO_START_WINDOW_MS;
      bucket = 'demo-start';
    } else if (path.startsWith('/api/v1/integrations/')) {
      limit = SIMULATOR_LIMIT;
      windowMs = SIMULATOR_WINDOW_MS;
      bucket = 'integrations';
    } else if (isMutation && path.startsWith('/api/v1/')) {
      limit = MUTATION_LIMIT;
      windowMs = MUTATION_WINDOW_MS;
      bucket = 'mutations';
    }

    if (bucket) {
      const result = this.limiter.check(`${ip}:${bucket}`, limit, windowMs);
      res.setHeader('X-RateLimit-Limit', String(limit));
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
        res.status(429).json({ statusCode: 429, message: 'Too many requests. Try again shortly.' });
        return;
      }
    }
    next();
  }
}
