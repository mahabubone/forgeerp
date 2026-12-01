import { describe, expect, it } from 'vitest';
import { cappedDepreciation, monthlyDepreciation } from './assets-math';

describe('fixed-asset depreciation helpers', () => {
  it('computes straight-line monthly depreciation', () => {
    expect(monthlyDepreciation('12000', 12)).toBe('1000.000000');
    expect(monthlyDepreciation('1200', 0)).toBe('0.000000');
  });

  it('caps depreciation at the remaining depreciable amount', () => {
    expect(cappedDepreciation('1200', '1100', '1000')).toBe('100.000000');
    expect(cappedDepreciation('1200', '0', '1000')).toBe('1000.000000');
  });
});