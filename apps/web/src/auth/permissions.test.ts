import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  filterByPermission,
  hasPermission,
  PERMISSION,
  PERMISSION_GROUPS,
  type PermittedItem,
} from './permissions';

describe('hasPermission', () => {
  it('denies by default when no permissions are granted', () => {
    expect(hasPermission([], 'org.manage')).toBe(false);
    expect(hasPermission(undefined, 'org.manage')).toBe(false);
    expect(hasPermission(null, 'org.manage')).toBe(false);
  });

  it('grants only explicitly listed permissions', () => {
    expect(hasPermission(['org.view'], 'org.view')).toBe(true);
    expect(hasPermission(['org.view'], 'org.manage')).toBe(false);
    expect(hasPermission(['user.manage'], 'finance.post')).toBe(false);
  });

  it('treats multiple required permissions as any-of', () => {
    expect(hasPermission(['user.view'], ['user.view', 'user.manage'])).toBe(true);
    expect(hasPermission(['user.manage'], ['user.view', 'user.manage'])).toBe(true);
    expect(hasPermission(['role.view'], ['user.view', 'user.manage'])).toBe(false);
  });
});

describe('filterByPermission', () => {
  const navigation: (PermittedItem & { label: string })[] = [
    { label: 'Overview' },
    { label: 'Organization', permission: ['org.view', 'org.manage'] },
    { label: 'Users', permission: 'user.view' },
    { label: 'Roles', permission: 'role.view' },
  ];

  it('keeps public items and removes items without permission', () => {
    const visible = filterByPermission(navigation, ['org.manage']).map((item) => item.label);
    expect(visible).toEqual(['Overview', 'Organization']);
  });

  it('returns only public items for an unprivileged user', () => {
    const visible = filterByPermission(navigation, []).map((item) => item.label);
    expect(visible).toEqual(['Overview']);
  });
});

describe('permission catalogue', () => {
  it('contains each sensitive permission exactly once', () => {
    expect(ALL_PERMISSIONS.filter((p) => p.value === 'finance.post')).toHaveLength(1);
    expect(ALL_PERMISSIONS.filter((p) => p.value === 'finance.reverse')).toHaveLength(1);
    expect(ALL_PERMISSIONS.filter((p) => p.value === 'user.manage')).toHaveLength(1);
    expect(PERMISSION_GROUPS.length).toBeGreaterThan(0);
  });

  it('defines Sprint 2 catalog, partner and banking permissions', () => {
    const values = new Set(ALL_PERMISSIONS.map((permission) => permission.value));
    for (const value of [
      PERMISSION.productView,
      PERMISSION.productManage,
      PERMISSION.partnerView,
      PERMISSION.partnerManage,
      PERMISSION.partnerCreditView,
      PERMISSION.bankView,
      PERMISSION.bankManage,
    ]) {
      expect(values.has(value)).toBe(true);
    }
    expect(ALL_PERMISSIONS.filter((p) => p.value === PERMISSION.bankManage)).toHaveLength(1);
  });

  it('defines Sprint 3 inventory permissions', () => {
    const values = new Set(ALL_PERMISSIONS.map((permission) => permission.value));
    for (const value of [
      PERMISSION.inventoryView,
      PERMISSION.inventoryManage,
      PERMISSION.inventoryReceive,
      PERMISSION.inventoryIssue,
    ]) {
      expect(values.has(value)).toBe(true);
    }
    expect(ALL_PERMISSIONS.filter((p) => p.value === PERMISSION.inventoryIssue)).toHaveLength(1);
  });

  it('filters inventory navigation and actions without granting them implicitly', () => {
    const items = [
      { label: 'Stock Overview', permission: PERMISSION.inventoryView },
      { label: 'Reservations', permission: PERMISSION.inventoryView },
      { label: 'Warehouses', permission: PERMISSION.inventoryView },
    ];
    expect(filterByPermission(items, [PERMISSION.inventoryView]).map((i) => i.label)).toEqual([
      'Stock Overview',
      'Reservations',
      'Warehouses',
    ]);
    expect(filterByPermission(items, [PERMISSION.partnerView])).toEqual([]);
    expect(hasPermission([PERMISSION.inventoryView], PERMISSION.inventoryIssue)).toBe(false);
    expect(hasPermission([PERMISSION.inventoryIssue], PERMISSION.inventoryView)).toBe(false);
  });

  it('filters catalog and partner navigation by the matching view permission', () => {
    const items = [
      { label: 'Products', permission: [PERMISSION.productView, PERMISSION.productManage] },
      { label: 'Customers', permission: [PERMISSION.partnerView, PERMISSION.partnerManage] },
      { label: 'Units', permission: [PERMISSION.productView, PERMISSION.productManage] },
    ];
    expect(filterByPermission(items, [PERMISSION.productManage]).map((i) => i.label)).toEqual([
      'Products',
      'Units',
    ]);
    expect(filterByPermission(items, [PERMISSION.partnerView]).map((i) => i.label)).toEqual([
      'Customers',
    ]);
  });
});
