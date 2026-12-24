import { describe, expect, it } from 'vitest';
import { DEMO_ROLE_PRESETS, DEMO_ROLE_NAMES, DEMO_ADMIN_PERMISSIONS, DEMO_SALES_PERMISSIONS, isDemoRolePreset } from './role-presets';

describe('demo role presets', () => {
  it('exposes the five presets and identifies valid ids', () => {
    expect(Object.keys(DEMO_ROLE_PRESETS)).toEqual(['executive', 'warehouse', 'production', 'sales', 'admin']);
    expect(DEMO_ROLE_NAMES).toContain('Demo Administrator');
    expect(isDemoRolePreset('sales')).toBe(true);
    expect(isDemoRolePreset('owner')).toBe(false);
    expect(isDemoRolePreset(undefined)).toBe(false);
  });

  it('keeps the demo administrator least-privilege', () => {
    expect(DEMO_ADMIN_PERMISSIONS).toContain('finance.post');
    expect(DEMO_ADMIN_PERMISSIONS).not.toContain('org.manage');
    expect(DEMO_ADMIN_PERMISSIONS).not.toContain('user.manage');
    expect(DEMO_ADMIN_PERMISSIONS).not.toContain('role.manage');
    expect(DEMO_ADMIN_PERMISSIONS).not.toContain('finance.reverse');
  });

  it('lets the demo sales role create invoices and record simulated payments only', () => {
    expect(DEMO_SALES_PERMISSIONS).toContain('sales.create');
    expect(DEMO_SALES_PERMISSIONS).toContain('finance.post');
    expect(DEMO_SALES_PERMISSIONS).not.toContain('sales.approve');
    expect(DEMO_SALES_PERMISSIONS).not.toContain('finance.reverse');
  });
});
