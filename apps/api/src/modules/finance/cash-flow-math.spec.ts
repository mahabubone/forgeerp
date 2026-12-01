import { describe, expect, it } from 'vitest';
import { classifyAccountType, reconciliationDifference } from './cash-flow-math';

describe('cash-flow and reconciliation helpers', () => {
  it('classifies account types into cash-flow classes', () => {
    expect(classifyAccountType('Revenue')).toBe('operating');
    expect(classifyAccountType('Expense')).toBe('operating');
    expect(classifyAccountType('Asset')).toBe('investing');
    expect(classifyAccountType('Liability')).toBe('financing');
    expect(classifyAccountType('Equity')).toBe('financing');
  });

  it('computes the reconciliation difference exactly', () => {
    expect(reconciliationDifference('1000', '500', ['300', '200'])).toBe('0.000000');
    expect(reconciliationDifference('1000', '500', ['300'])).toBe('200.000000');
    expect(reconciliationDifference('400', '500', ['300'])).toBe('-400.000000');
  });
});