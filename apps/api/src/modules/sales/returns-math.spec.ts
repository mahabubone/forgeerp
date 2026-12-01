import { describe, expect, it } from 'vitest';
import { exceedsQuantity, sumLineTotals } from './returns-math';

describe('returns helpers', () => {
  it('sums credit-note line totals exactly', () => {
    expect(sumLineTotals(['10.000000', '5.500000'])).toBe('15.500000');
    expect(sumLineTotals([])).toBe('0.000000');
  });

  it('detects quantities that exceed the cap', () => {
    expect(exceedsQuantity('6', '5')).toBe(true);
    expect(exceedsQuantity('5', '5')).toBe(false);
    expect(exceedsQuantity('4', '5')).toBe(false);
  });
});