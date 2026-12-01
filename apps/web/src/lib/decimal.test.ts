import { describe, expect, it } from 'vitest';
import { isPositiveDecimal, isValidDecimal, normalizeDecimal, subtractDecimals } from './decimal';

describe('isValidDecimal', () => {
  it('accepts exact decimal strings with the configured scale', () => {
    expect(isValidDecimal('12', { allowEmpty: true })).toBe(true);
    expect(isValidDecimal('1.5', { allowEmpty: true })).toBe(true);
    expect(isValidDecimal('.75', { allowEmpty: true })).toBe(true);
    expect(isValidDecimal('0.123456', { maxScale: 6 })).toBe(true);
    expect(isValidDecimal('', { allowEmpty: true })).toBe(true);
  });

  it('rejects floats in exponent form, extra precision and negatives by default', () => {
    expect(isValidDecimal('1e3')).toBe(false);
    expect(isValidDecimal('1.1234567', { maxScale: 6 })).toBe(false);
    expect(isValidDecimal('-1')).toBe(false);
    expect(isValidDecimal('1,5')).toBe(false);
    expect(isValidDecimal('abc')).toBe(false);
    expect(isValidDecimal('')).toBe(false);
    expect(isValidDecimal('.')).toBe(false);
  });

  it('allows negatives only when explicitly requested', () => {
    expect(isValidDecimal('-2.5', { allowNegative: true })).toBe(true);
  });
});

describe('isPositiveDecimal', () => {
  it('rejects zero and negative values without using floating point', () => {
    expect(isPositiveDecimal('0')).toBe(false);
    expect(isPositiveDecimal('0.0000')).toBe(false);
    expect(isPositiveDecimal('.0')).toBe(false);
    expect(isPositiveDecimal('-1')).toBe(false);
    expect(isPositiveDecimal('0.000001')).toBe(true);
    expect(isPositiveDecimal('12.5')).toBe(true);
  });
});

describe('subtractDecimals', () => {
  it('subtracts exactly without floating point artifacts', () => {
    expect(subtractDecimals('10', '3')).toBe('7');
    expect(subtractDecimals('10.000000', '3.5')).toBe('6.5');
    expect(subtractDecimals('0.3', '0.1')).toBe('0.2');
    expect(subtractDecimals('2', '5')).toBe('-3');
    expect(subtractDecimals('-1.5', '0.5')).toBe('-2');
  });
});

describe('normalizeDecimal', () => {
  it('trims without converting to a number', () => {
    expect(normalizeDecimal('  001.200  ')).toBe('001.200');
    expect(normalizeDecimal(null)).toBe('');
  });
});
