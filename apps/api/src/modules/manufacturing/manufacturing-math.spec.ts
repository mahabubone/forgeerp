import { describe, expect, it } from 'vitest';
import {
  canConsume,
  canRecordOutput,
  requiredComponentQuantity,
  remainingOutput,
  totalMaterialCost,
} from './manufacturing-math';

describe('manufacturing decimal math', () => {
  it('calculates component requirements with scrap', () => {
    expect(requiredComponentQuantity('2', '5')).toBe('10.000000');
    expect(requiredComponentQuantity('0.5', '3')).toBe('1.500000');
    expect(requiredComponentQuantity('2', '5', '10')).toBe('11.000000');
  });

  it('calculates remaining output', () => {
    expect(remainingOutput('5', '3')).toBe('2.000000');
    expect(remainingOutput('5', '5')).toBe('0.000000');
  });

  it('caps output at the planned quantity', () => {
    expect(canRecordOutput('5', '4', '1')).toBe(true);
    expect(canRecordOutput('5', '4', '2')).toBe(false);
    expect(canRecordOutput('5', '5', '0')).toBe(false);
  });

  it('caps consumption at the issued quantity', () => {
    expect(canConsume('10', '9', '1')).toBe(true);
    expect(canConsume('10', '9', '2')).toBe(false);
  });

  it('sums material cost exactly', () => {
    expect(totalMaterialCost([])).toBe('0.000000');
    expect(totalMaterialCost([{ quantity: '2', unitCost: '10.5' }, { quantity: '3', unitCost: '2.25' }])).toBe('27.750000');
  });
});
