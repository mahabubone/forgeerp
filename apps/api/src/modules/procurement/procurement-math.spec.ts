import { describe, expect, it } from 'vitest';
import {
  canPostBill,
  calculateVariances,
  documentTotal,
  lineTotal,
  movementTypeForPurpose,
  remainingQuantity,
} from './procurement-math';

describe('procurement decimal math', () => {
  it('calculates line and document totals without floating point drift', () => {
    expect(lineTotal('2', '12.50')).toBe('25.000000');
    expect(lineTotal('3', '10')).toBe('30.000000');
    expect(documentTotal(['25.000000', '10.500000'])).toBe('35.500000');
  });

  it('computes remaining quantity from received units', () => {
    expect(remainingQuantity('10', '4')).toBe('6.000000');
    expect(remainingQuantity('10', '10')).toBe('0.000000');
  });

  it('calculates bill variances against receipts and order price', () => {
    const variance = calculateVariances('10', '12', '8', '11');
    expect(variance.quantityVariance).toBe('2.000000');
    expect(variance.priceVariance).toBe('1.000000');
    expect(variance.hasVariance).toBe(true);
    expect(calculateVariances('8', '11', '8', '11').hasVariance).toBe(false);
  });

  it('requires acknowledgement to post a bill with variances', () => {
    expect(canPostBill(true, false)).toBe(false);
    expect(canPostBill(true, true)).toBe(true);
    expect(canPostBill(false, false)).toBe(true);
  });

  it('maps manual issue purposes to existing movement types', () => {
    expect(movementTypeForPurpose('production')).toBe('production_issue');
    expect(movementTypeForPurpose('customer')).toBe('sales_issue');
  });
});
