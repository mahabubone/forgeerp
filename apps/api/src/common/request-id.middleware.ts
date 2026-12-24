import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { log } from '../common/logging';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = (req.headers['x-request-id'] as string | undefined)?.slice(0, 100) ?? randomUUID();
    res.setHeader('X-Request-Id', requestId);
    // Never log the query string: webhook callback tokens and filter params may be sensitive.
    log('info', `${req.method} ${req.path}`, { requestId });
    next();
  }
}