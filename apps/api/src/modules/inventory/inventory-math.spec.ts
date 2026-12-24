import { describe, expect, it } from 'vitest';
import {
  addQuantities,
  availableQuantity,
  canReserve,
  divideDecimal,
  isNonNegativeDecimal,
  subtractQuantities,
  weightedAverageCost,
} from './inventory-math';

describe('decimal-safe stock math', () => {
  it('divides decimals without floating point drift', () => {
    expect(divideDecimal('1', '3')).toBe('0.333333');
    expect(divideDecimal('450', '5')).toBe('90.000000');
    expect(() => divideDecimal('1', '0')).toThrow('Division by zero');
  });

  it('adds quantities without floating point drift', () => {
    expect(addQuantities('10', '3.25')).toBe('13.250000');
    expect(addQuantities('0.000001', '0.000002')).toBe('0.000003');
  });

  it('subtracts quantities including a negative difference', () => {
    expect(subtractQuantities('10', '3')).toBe('7.000000');
    expect(subtractQuantities('3', '10')).toBe('-7.000000');
  });

  it('computes available as on-hand minus reserved', () => {
    expect(availableQuantity('10', '3')).toBe('7.000000');
    expect(availableQuantity('10.500000', '0.250000')).toBe('10.250000');
  });

  it('rejects malformed or negative decimals', () => {
    expect(isNonNegativeDecimal('0')).toBe(true);
    expect(isNonNegativeDecimal('12.345678')).toBe(true);
    expect(isNonNegativeDecimal('-1')).toBe(false);
    expect(isNonNegativeDecimal('1.1234567')).toBe(false);
    expect(isNonNegativeDecimal('abc')).toBe(false);
  });

  it('checks reservation against available quantity', () => {
    expect(canReserve('10', '3', '7')).toBe(true);
    expect(canReserve('10', '3', '8')).toBe(false);
    expect(canReserve('10', '0', '0')).toBe(false);
  });

  it('calculates weighted average cost without floating point drift', () => {
    expect(weightedAverageCost('0', '0', '10', '100')).toBe('100.000000');
    expect(weightedAverageCost('10', '100', '10', '200')).toBe('150.000000');
    expect(weightedAverageCost('3', '10.5', '1', '2.25')).toBe('8.437500');
  });
});
