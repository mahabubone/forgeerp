import { describe, expect, it } from 'vitest';
import {
  formatKpiValue,
  kpiScopeLabel,
  notificationLabel,
  reportFilename,
} from './reporting-ui';

describe('reporting UI helpers', () => {
  it('formats KPI values with the organization currency', () => {
    expect(formatKpiValue({ key: 'sales_value', value: '100.000000' })).toBe('100.000000 BDT');
    expect(formatKpiValue({ key: 'sales_value', value: '100.000000' }, 'USD')).toBe('100.000000 USD');
    expect(formatKpiValue({ key: 'open_sales_orders', value: '3' })).toBe('3');
  });

  it('replaces raw organization ids in KPI scopes', () => {
    const id = '52397b4d-9614-403a-ab3c-d36812666bc6';
    expect(kpiScopeLabel(`organization ${id}`, 'Northstar Furniture Works')).toBe('Northstar Furniture Works');
    expect(kpiScopeLabel(`organization ${id}`)).toBe('Current organization');
    expect(kpiScopeLabel('All warehouses', 'Northstar Furniture Works')).toBe('All warehouses');
  });

  it('labels notification types', () => {
    expect(notificationLabel('approval_required')).toBe('Approval required');
    expect(notificationLabel('low_stock')).toBe('Low stock');
  });

  it('builds safe report filenames', () => {
    expect(reportFilename('Stock / Overview')).toBe('stock-overview.csv');
  });
});