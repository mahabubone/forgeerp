import { describe, expect, it } from 'vitest';
import { RateLimiter } from './rate-limit.middleware';

describe('rate limiter', () => {
  it('allows up to the limit inside the window and blocks excess attempts', () => {
    const limiter = new RateLimiter();
    const now = new Date('2026-12-24T10:00:00Z');
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.check('ip-a:demo', 3, 60_000, now).allowed).toBe(true);
    }
    const blocked = limiter.check('ip-a:demo', 3, 60_000, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    // Other buckets are unaffected.
    expect(limiter.check('ip-b:demo', 3, 60_000, now).allowed).toBe(true);
  });

  it('resets after the window expires', () => {
    const limiter = new RateLimiter();
    const start = new Date('2026-12-24T10:00:00Z');
    expect(limiter.check('k', 1, 1_000, start).allowed).toBe(true);
    expect(limiter.check('k', 1, 1_000, new Date(start.getTime() + 500)).allowed).toBe(false);
    expect(limiter.check('k', 1, 1_000, new Date(start.getTime() + 1_001)).allowed).toBe(true);
  });
});
