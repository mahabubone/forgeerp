import { describe, expect, it } from 'vitest';
import { isStaleSession, staleSessionCutoff } from './session-cleanup-math';

const now = new Date('2026-12-02T12:00:00.000Z');

describe('session cleanup helpers', () => {
  it('treats expired sessions as stale', () => {
    expect(isStaleSession({ expiresAt: new Date('2026-12-01T12:00:00Z'), revokedAt: null }, now, 7)).toBe(true);
  });

  it('keeps active unrevoked sessions', () => {
    expect(isStaleSession({ expiresAt: new Date('2026-12-03T12:00:00Z'), revokedAt: null }, now, 7)).toBe(false);
  });

  it('purges revoked sessions only after the retention window', () => {
    expect(isStaleSession({ expiresAt: new Date('2026-12-10T12:00:00Z'), revokedAt: new Date('2026-11-20T12:00:00Z') }, now, 7)).toBe(true);
    expect(isStaleSession({ expiresAt: new Date('2026-12-10T12:00:00Z'), revokedAt: new Date('2026-11-30T12:00:00Z') }, now, 7)).toBe(false);
  });

  it('computes a 7-day cutoff', () => {
    expect(staleSessionCutoff(now, 7).toISOString()).toBe('2026-11-25T12:00:00.000Z');
  });
});