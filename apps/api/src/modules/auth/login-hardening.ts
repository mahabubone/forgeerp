export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

export function shouldLock(count: number): boolean {
  return count >= MAX_FAILED_LOGINS;
}

export function lockoutUntil(now = new Date()): Date {
  return new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000);
}

export function isLocked(lockedUntil: Date | null, now = new Date()): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}