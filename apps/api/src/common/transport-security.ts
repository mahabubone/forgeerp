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

export function hashIp(ip: string, salt = 'forgerp'): string {
  // Stable, non-reversible identifier for rate-limit bookkeeping.
  let hash = 0;
  for (let i = 0; i < ip.length; i += 1) hash = (hash * 31 + ip.charCodeAt(i)) | 0;
  return `${salt}-${Math.abs(hash).toString(16)}`;
}