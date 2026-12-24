import { createHash } from 'node:crypto';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 50;

export function csrfTokenValid(cookie?: string, header?: string): boolean {
  if (!cookie || !header) return false;
  return cookie === header && /^[A-Za-z0-9_-]{16,128}$/.test(cookie);
}

export function shouldThrottleIp(attempts: number, windowStart: Date | null, now = new Date()): boolean {
  if (!windowStart || now.getTime() - windowStart.getTime() > WINDOW_MS) return false;
  return attempts >= MAX_ATTEMPTS;
}

export function hashIp(ip: string, salt = process.env.IP_HASH_SALT ?? 'forgerp'): string {
  // Stable, keyed digest for rate-limit bookkeeping; raw IP is never persisted.
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}