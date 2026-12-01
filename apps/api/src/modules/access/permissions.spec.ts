import { describe, expect, it } from 'vitest';
import { uniquePermissions } from './permissions';
import { STARTER_ROLES } from './starter-roles';

describe('uniquePermissions', () => {
  it('merges roles and removes duplicates', () => {
    expect(uniquePermissions(['sales.view', 'org.view', 'sales.view'])).toEqual([
      'sales.view',
      'org.view',
    ]);
  });

  it('returns an empty list when no permissions are granted', () => {
    expect(uniquePermissions([])).toEqual([]);
  });
});

describe('starter roles', () => {
  it('keeps sensitive finance and user-management permissions assignable', () => {
    expect(STARTER_ROLES['Organization Owner']).toContain('finance.post');
    expect(STARTER_ROLES['Organization Owner']).toContain('finance.reverse');
    expect(STARTER_ROLES['Organization Owner']).toContain('user.manage');
    expect(STARTER_ROLES.Accountant).toContain('finance.post');
    expect(STARTER_ROLES.Warehouse).not.toContain('finance.post');
    expect(STARTER_ROLES.Sales).not.toContain('user.manage');
  });

  it('gives Management Viewer no mutation permissions', () => {
    const mutations = STARTER_ROLES['Management Viewer'].filter(
      (permission) => !permission.endsWith('.view'),
    );
    expect(mutations).toEqual([]);
  });
});
