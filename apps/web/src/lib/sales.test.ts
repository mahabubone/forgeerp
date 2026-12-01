import { describe, expect, it } from 'vitest';
import {
  canDeliver,
  deliveredRemaining,
  quotationStatusLabel,
  salesLineTotal,
  salesOrderStatusLabel,
} from './sales';

describe('sales display helpers', () => {
  it('calculates line totals exactly', () => {
    expect(salesLineTotal('2', '12.50')).toBe('25.000000');
  });

  it('calculates remaining delivered quantity', () => {
    expect(deliveredRemaining('10', '4')).toBe('6.000000');
  });

  it('caps delivery at the ordered quantity', () => {
    expect(canDeliver('10', '4', '6')).toBe(true);
    expect(canDeliver('10', '4', '7')).toBe(false);
  });

  it('labels quotation and order statuses', () => {
    expect(quotationStatusLabel('CONVERTED')).toBe('Converted');
    expect(salesOrderStatusLabel('PARTIALLY_FULFILLED')).toBe('Partially Fulfilled');
  });
});