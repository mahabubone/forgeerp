import { describe, expect, it } from 'vitest';
import {
  formatKpiValue,
  notificationLabel,
  reportFilename,
} from './reporting-ui';

describe('reporting UI helpers', () => {
  it('formats KPI values with units', () => {
    expect(formatKpiValue({ key: 'sales_value', value: '100.000000' })).toBe('100.000000 BDT');
    expect(formatKpiValue({ key: 'open_sales_orders', value: '3' })).toBe('3');
  });

  it('labels notification types', () => {
    expect(notificationLabel('approval_required')).toBe('Approval required');
    expect(notificationLabel('low_stock')).toBe('Low stock');
  });

  it('builds safe report filenames', () => {
    expect(reportFilename('Stock / Overview')).toBe('stock-overview.csv');
  });
});