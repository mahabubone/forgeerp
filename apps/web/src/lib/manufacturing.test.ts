import { describe, expect, it } from 'vitest';
import {
  bomStatusLabel,
  canReleaseWorkOrder,
  outputRemaining,
  requirementQuantity,
  workOrderStatusLabel,
} from './manufacturing';

describe('manufacturing display helpers', () => {
  it('calculates requirement quantities with scrap', () => {
    expect(requirementQuantity('2', '5')).toBe('10.000000');
    expect(requirementQuantity('2', '5', '10')).toBe('11.000000');
  });

  it('calculates remaining output', () => {
    expect(outputRemaining('5', '3')).toBe('2.000000');
    expect(outputRemaining('5', '5')).toBe('0.000000');
  });

  it('allows release only from draft', () => {
    expect(canReleaseWorkOrder('DRAFT')).toBe(true);
    expect(canReleaseWorkOrder('RELEASED')).toBe(false);
  });

  it('labels BOM and work-order statuses', () => {
    expect(bomStatusLabel('ACTIVE')).toBe('Active');
    expect(workOrderStatusLabel('PARTIALLY_COMPLETED')).toBe('Partially Completed');
    expect(workOrderStatusLabel('ON_HOLD')).toBe('On Hold');
  });
});