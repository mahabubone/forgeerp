import { describe, expect, it } from 'vitest';
import { csrfTokenValid, hashIp, shouldThrottleIp } from './transport-security';

describe('transport security helpers', () => {
  it('validates CSRF double-submit tokens', () => {
    const token = 'abcdefghijklmnop';
    expect(csrfTokenValid(token, token)).toBe(true);
    expect(csrfTokenValid(token, 'differenttoken1234')).toBe(false);
    expect(csrfTokenValid(undefined, token)).toBe(false);
    expect(csrfTokenValid('short', 'short')).toBe(false);
  });

  it('throttles only inside the window', () => {
    const now = new Date('2026-12-04T12:00:00Z');
    expect(shouldThrottleIp(50, new Date('2026-12-04T11:50:00Z'), now)).toBe(true);
    expect(shouldThrottleIp(50, new Date('2026-12-04T11:00:00Z'), now)).toBe(false);
    expect(shouldThrottleIp(1, new Date('2026-12-04T11:50:00Z'), now)).toBe(false);
  });

  it('hashes IPs without returning the original', () => {
    const hash = hashIp('192.0.2.10');
    expect(hash).not.toContain('192.0.2.10');
    expect(hash).toBe(hashIp('192.0.2.10'));
  });
});