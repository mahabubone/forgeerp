export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export function isExpired(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}

export function normalizedEmail(value: string): string {
  return value.trim().toLowerCase();
}