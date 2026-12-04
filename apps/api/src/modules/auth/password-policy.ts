const MIN_LENGTH = 12;
const CLASSES = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/];

export function isStrongPassword(value: string): boolean {
  if (value.length < MIN_LENGTH) return false;
  return CLASSES.filter((pattern) => pattern.test(value)).length >= 3;
}

export function isExpired(expiresAt: Date, now = new Date()): boolean {
  return expiresAt.getTime() <= now.getTime();
}