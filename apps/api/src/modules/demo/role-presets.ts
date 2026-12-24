export const DEMO_ROLE_PRESETS = {
  executive: {
    label: 'Executive / Viewer',
    roleName: 'Management Viewer',
    description: 'Inspect dashboards, reports and documents without write access.',
  },
  warehouse: {
    label: 'Warehouse',
    roleName: 'Warehouse',
    description: 'Inspect stock and perform allowed inventory movements.',
  },
  production: {
    label: 'Production',
    roleName: 'Production Operator',
    description: 'Inspect BOMs and work orders and execute production steps.',
  },
  sales: {
    label: 'Sales',
    roleName: 'Demo Sales',
    description: 'Create sales documents and initiate simulated invoice payment.',
  },
  admin: {
    label: 'Demo Administrator',
    roleName: 'Demo Administrator',
    description: 'Inspect the Integration Lab and run demo scenarios. No user or organization administration.',
  },
} as const;

export type DemoRolePreset = keyof typeof DEMO_ROLE_PRESETS;

export const DEMO_ROLE_NAMES = Object.values(DEMO_ROLE_PRESETS).map((preset) => preset.roleName);

/** Least-privilege permission set for the demo administrator preset. */
export const DEMO_ADMIN_PERMISSIONS = [
  'org.view',
  'user.view',
  'role.view',
  'notif.view',
  'audit.view',
  'product.view',
  'partner.view',
  'inventory.view',
  'procurement.view',
  'production.view',
  'sales.view',
  'finance.view',
  'finance.post',
  'product.manage',
  'partner.manage',
  'procurement.create',
  'procurement.approve',
  'inventory.view',
  'inventory.manage',
  'inventory.receive',
  'inventory.issue',
  'inventory.transfer',
  'production.view',
  'production.plan',
  'production.execute',
  'sales.create',
  'sales.approve',
  'sales.deliver',
  'crm.view',
  'hrm.view',
  'assets.view',
  'consol.view',
  'stat.view',
] as const;

export const DEMO_SALES_PERMISSIONS = [
  'org.view',
  'notif.view',
  'product.view',
  'partner.view',
  'inventory.view',
  'sales.view',
  'sales.create',
  'sales.deliver',
  'finance.view',
  'finance.post',
  'crm.view',
] as const;

export function isDemoRolePreset(value: unknown): value is DemoRolePreset {
  return typeof value === 'string' && value in DEMO_ROLE_PRESETS;
}
