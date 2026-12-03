import { describe, expect, it } from 'vitest';
import { isLocked, lockoutUntil, shouldLock } from './login-hardening';

describe('login hardening helpers', () => {
  it('locks after the threshold', () => {
    expect(shouldLock(4)).toBe(false);
    expect(shouldLock(5)).toBe(true);
  });

  it('checks time-bounded lockouts', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    const until = lockoutUntil(now);
    expect(isLocked(until, now)).toBe(true);
    expect(isLocked(until, new Date('2026-12-03T12:20:00Z'))).toBe(false);
    expect(isLocked(null, now)).toBe(false);
  });
});