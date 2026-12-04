import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { csrfTokenValid } from './transport-security';

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export const CSRF_COOKIE = 'forgerp_csrf';
export const CSRF_HEADER = 'x-csrf-token';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const cookie = readCookie(req.headers.cookie, CSRF_COOKIE);
    if (SAFE.has(req.method)) return next();

    // Requests made without a CSRF cookie (API clients) do not need a token;
    // browser sessions obtain one from GET /auth/csrf before mutating.
    if (!cookie) return next();

    const header = req.headers[CSRF_HEADER] as string | undefined;
    if (!csrfTokenValid(cookie, header)) {
      res.status(403).json({ statusCode: 403, message: 'CSRF token is missing or invalid', error: 'Forbidden' });
      return;
    }
    next();
  }
}

export function issueCsrfCookie(response: Response): string {
  const token = randomBytes(24).toString('hex');
  response.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  return token;
}
