import { describe, expect, it } from 'vitest';
import { isDue, isValidFrequency } from './schedule-math';

describe('report schedule helpers', () => {
  it('validates frequencies', () => {
    expect(isValidFrequency('daily')).toBe(true);
    expect(isValidFrequency('hourly')).toBe(false);
  });

  it('checks due dates', () => {
    const now = new Date('2026-12-03T12:00:00Z');
    expect(isDue(null, now, 'daily')).toBe(true);
    expect(isDue(new Date('2026-12-03T00:00:00Z'), now, 'daily')).toBe(false);
    expect(isDue(new Date('2026-12-01T00:00:00Z'), now, 'daily')).toBe(true);
    expect(isDue(new Date('2026-11-01T00:00:00Z'), now, 'monthly')).toBe(true);
  });
});