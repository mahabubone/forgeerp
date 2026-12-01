import { describe, expect, it } from 'vitest';
import {
  canDeliver,
  canReserveAll,
  deliveredRemaining,
  salesLineTotal,
} from './sales-math';

describe('sales decimal math', () => {
  it('calculates sales line totals exactly', () => {
    expect(salesLineTotal('2', '12.50')).toBe('25.000000');
    expect(salesLineTotal('0.333333', '3')).toBe('0.999999');
  });

  it('calculates delivered and remaining quantities', () => {
    expect(deliveredRemaining('10', '4')).toBe('6.000000');
    expect(deliveredRemaining('10', '10')).toBe('0.000000');
  });

  it('caps delivery at the ordered quantity', () => {
    expect(canDeliver('10', '4', '6')).toBe(true);
    expect(canDeliver('10', '4', '7')).toBe(false);
  });

  it('requires all lines to be reservable', () => {
    expect(canReserveAll(['10', '5'], ['4', '5'])).toBe(true);
    expect(canReserveAll(['10', '5'], ['4', '6'])).toBe(false);
  });
});