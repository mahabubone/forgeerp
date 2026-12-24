/** Stable permission strings returned by GET /auth/me. */
export const PERMISSION = {
  orgView: 'org.view',
  orgManage: 'org.manage',
  userView: 'user.view',
  userManage: 'user.manage',
  roleView: 'role.view',
  roleManage: 'role.manage',
  financePost: 'finance.post',
  financeReverse: 'finance.reverse',
  productView: 'product.view',
  productManage: 'product.manage',
  partnerView: 'partner.view',
  partnerManage: 'partner.manage',
  partnerCreditView: 'partner.credit.view',
  bankView: 'bank.view',
  bankManage: 'bank.manage',
  inventoryView: 'inventory.view',
  inventoryManage: 'inventory.manage',
  inventoryReceive: 'inventory.receive',
  inventoryIssue: 'inventory.issue',
  procurementView: 'procurement.view',
  procurementCreate: 'procurement.create',
  procurementApprove: 'procurement.approve',
  procurementManage: 'procurement.manage',
  productionView: 'production.view',
  productionPlan: 'production.plan',
  productionExecute: 'production.execute',
  salesView: 'sales.view',
  salesCreate: 'sales.create',
  salesApprove: 'sales.approve',
  financeView: 'finance.view',
  financeManage: 'finance.manage',
  auditView: 'audit.view',
  crmView: 'crm.view',
  crmManage: 'crm.manage',
  hrmView: 'hrm.view',
  hrmManage: 'hrm.manage',
  assetsView: 'assets.view',
  assetsManage: 'assets.manage',
  consolView: 'consol.view',
  consolManage: 'consol.manage',
  statView: 'stat.view',
  statManage: 'stat.manage',
  statReview: 'stat.review',
} as const;

export type PermissionValue = (typeof PERMISSION)[keyof typeof PERMISSION];

export interface PermissionDefinition {
  value: string;
  label: string;
  description?: string;
}

export interface PermissionGroup {
  label: string;
  permissions: PermissionDefinition[];
}

/** Grouped permission catalogue. Values are stable API strings, never role display names. */
export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    label: 'Organization',
    permissions: [
      { value: PERMISSION.orgView, label: 'View organization settings' },
      {
        value: PERMISSION.orgManage,
        label: 'Manage organization settings',
        description: 'Includes currency, timezone and organization status.',
      },
    ],
  },
  {
    label: 'Users and memberships',
    permissions: [
      { value: PERMISSION.userView, label: 'View members' },
      {
        value: PERMISSION.userManage,
        label: 'Manage memberships',
        description: 'Invite users, change status and assign roles.',
      },
    ],
  },
  {
    label: 'Roles and permissions',
    permissions: [
      { value: PERMISSION.roleView, label: 'View roles' },
      {
        value: PERMISSION.roleManage,
        label: 'Manage roles and permission sets',
        description: 'Cannot grant permissions the actor does not hold.',
      },
    ],
  },
  {
    label: 'Catalog',
    permissions: [
      { value: PERMISSION.productView, label: 'View products, categories and units' },
      {
        value: PERMISSION.productManage,
        label: 'Manage products, categories and units',
        description: 'Includes defining explicit unit conversions.',
      },
    ],
  },
  {
    label: 'Business partners',
    permissions: [
      { value: PERMISSION.partnerView, label: 'View customers and suppliers' },
      {
        value: PERMISSION.partnerManage,
        label: 'Manage customers and suppliers',
        description: 'Read and update commercial and contact details.',
      },
    ],
  },
  {
    label: 'Sensitive partner data',
    permissions: [
      {
        value: PERMISSION.partnerCreditView,
        label: 'View customer credit limits',
        description: 'Display only; stored for reference and not enforced at order confirmation.',
      },
      {
        value: PERMISSION.bankView,
        label: 'View supplier bank details',
        description: 'Assign only to roles that need banking information.',
      },
      {
        value: PERMISSION.bankManage,
        label: 'Edit supplier bank details',
        description: 'Separately assignable from ordinary supplier management.',
      },
    ],
  },
  {
    label: 'Inventory',
    permissions: [
      { value: PERMISSION.inventoryView, label: 'View warehouses and stock' },
      {
        value: PERMISSION.inventoryManage,
        label: 'Manage warehouses and locations',
        description: 'Configuration only; does not imply posting stock movements.',
      },
      {
        value: PERMISSION.inventoryReceive,
        label: 'Post opening balances and receipts',
        description: 'Separately assignable posting permission.',
      },
      {
        value: PERMISSION.inventoryIssue,
        label: 'Reserve and release stock',
        description: 'Changes reserved and available quantities, never on-hand.',
      },
    ],
  },
  {
    label: 'Procurement',
    permissions: [
      { value: PERMISSION.procurementView, label: 'View procurement documents' },
      {
        value: PERMISSION.procurementCreate,
        label: 'Create and submit purchasing documents',
        description: 'Requisitions, purchase orders, receipts and bills according to role.',
      },
      {
        value: PERMISSION.procurementApprove,
        label: 'Approve requisitions and purchase orders',
        description: 'Separately assignable from document creation.',
      },
      {
        value: PERMISSION.procurementManage,
        label: 'Close or cancel purchase orders',
        description: 'Exceptional document actions only.',
      },
    ],
  },
  {
    label: 'Sales',
    permissions: [
      { value: PERMISSION.salesView, label: 'View quotations, orders and deliveries' },
      {
        value: PERMISSION.salesCreate,
        label: 'Create and submit sales documents',
        description: 'Quotations, orders and delivery preparation.',
      },
      {
        value: PERMISSION.salesApprove,
        label: 'Approve and confirm sales orders',
        description: 'Separately assignable from order creation.',
      },
    ],
  },
  {
    label: 'Manufacturing',
    permissions: [
      { value: PERMISSION.productionView, label: 'View BOMs, work orders and production' },
      {
        value: PERMISSION.productionPlan,
        label: 'Plan production',
        description: 'Create BOMs and work orders, release, hold and close.',
      },
      {
        value: PERMISSION.productionExecute,
        label: 'Execute production',
        description: 'Start work, issue materials, record consumption and output.',
      },
    ],
  },
  {
    label: 'Finance (sensitive)',
    permissions: [
      { value: PERMISSION.financeView, label: 'View financial records and reports' },
      {
        value: PERMISSION.financePost,
        label: 'Post financial documents',
        description: 'Assign separately from ordinary operational permissions.',
      },
      {
        value: PERMISSION.financeReverse,
        label: 'Reverse posted financial documents',
        description: 'Assign separately from ordinary operational permissions.',
      },
      {
        value: PERMISSION.financeManage,
        label: 'Maintain accounts and accounting periods',
        description: 'Configuration only; does not imply posting permission.',
      },
    ],
  },
];

export const ALL_PERMISSIONS: PermissionDefinition[] = PERMISSION_GROUPS.flatMap(
  (group) => group.permissions,
);

/** Deny by default. When several permissions are required, any one of them grants access. */
export function hasPermission(
  granted: readonly string[] | null | undefined,
  required: string | readonly string[],
): boolean {
  if (!granted || granted.length === 0) return false;
  const needed = typeof required === 'string' ? [required] : required;
  if (needed.length === 0) return true;
  const grantedSet = new Set(granted);
  return needed.some((permission) => grantedSet.has(permission));
}

export interface PermittedItem {
  permission?: string | readonly string[];
}

/** Presentation-only navigation/action filtering; the backend remains authoritative. */
export function filterByPermission<T extends PermittedItem>(
  items: readonly T[],
  granted: readonly string[] | null | undefined,
): T[] {
  return items.filter(
    (item) => item.permission === undefined || hasPermission(granted, item.permission),
  );
}
