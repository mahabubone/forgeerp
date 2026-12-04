import { describe, expect, it } from 'vitest';
import { isExpired, normalizedEmail } from './email-verification-math';

describe('email verification helpers', () => {
  it('normalizes email addresses', () => {
    expect(normalizedEmail(' Admin@Example.COM ')).toBe('admin@example.com');
  });

  it('detects expired tokens', () => {
    const now = new Date('2026-12-04T12:00:00Z');
    expect(isExpired(new Date('2026-12-03T12:00:00Z'), now)).toBe(true);
    expect(isExpired(new Date('2026-12-05T12:00:00Z'), now)).toBe(false);
  });
});