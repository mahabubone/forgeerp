import { describe, expect, it } from 'vitest';
import { convertToBase, isPositiveRate } from './money';

describe('multi-currency helpers', () => {
  it('converts to base currency exactly', () => {
    expect(convertToBase('100', '1.5')).toBe('150.000000');
    expect(convertToBase('10.5', '0.5')).toBe('5.250000');
    expect(convertToBase('100', '1')).toBe('100.000000');
  });

  it('rejects non-positive rates', () => {
    expect(isPositiveRate('1.5')).toBe(true);
    expect(isPositiveRate('0')).toBe(false);
    expect(isPositiveRate('-1')).toBe(false);
  });
});