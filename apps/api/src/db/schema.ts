import { sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    passwordChangedAt: timestamp('password_changed_at', { withTimezone: true }),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    failedLoginCount: integer('failed_login_count').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    fullName: text('full_name').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(table.email),
    check('users_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    businessIdentifier: text('business_identifier').notNull(),
    baseCurrency: text('base_currency').notNull().default('BDT'),
    timezone: text('timezone').notNull().default('Asia/Dhaka'),
    fiscalYearPreference: text('fiscal_year_preference'),
    documentNumberingDefaults: jsonb('document_numbering_defaults')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    taxSettings: jsonb('tax_settings')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('organizations_business_identifier_unique').on(table.businessIdentifier),
    check('organizations_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const branches = pgTable(
  'branches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    legalEntityReference: text('legal_entity_reference'),
    isDefault: boolean('is_default').notNull().default(false),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('branches_org_code_unique').on(table.organizationId, table.code),
    uniqueIndex('branches_org_default_unique').on(table.organizationId).where(sql`${table.isDefault} = true`),
    check('branches_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('memberships_org_user_unique').on(table.organizationId, table.userId),
    index('memberships_user_idx').on(table.userId),
    check('memberships_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    permissions: jsonb('permissions').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('roles_org_name_unique').on(table.organizationId, table.name),
    check('roles_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const membershipRoles = pgTable(
  'membership_roles',
  {
    membershipId: uuid('membership_id')
      .notNull()
      .references(() => memberships.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.membershipId, table.roleId] })],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    activeOrganizationId: uuid('active_organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_unique').on(table.tokenHash),
    index('sessions_user_idx').on(table.userId),
  ],
);

export const auditRetentionPolicies = pgTable('audit_retention_policies', {
  organizationId: uuid('organization_id').primaryKey().references(() => organizations.id, { onDelete: 'cascade' }),
  retentionDays: integer('retention_days').notNull().default(365),
  archivedBefore: timestamp('archived_before', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    summary: text('summary'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('audit_logs_org_created_idx').on(table.organizationId, table.createdAt),
  ],
);

export interface ContactEntry {
  name: string;
  email?: string;
  phone?: string;
}

export interface AddressValue {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export interface BankDetailsValue {
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  routingNumber?: string;
}

export const units = pgTable(
  'units',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('units_org_code_unique').on(table.organizationId, table.code),
    check('units_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const unitConversions = pgTable(
  'unit_conversions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    fromUnitId: uuid('from_unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    toUnitId: uuid('to_unit_id')
      .notNull()
      .references(() => units.id, { onDelete: 'cascade' }),
    factor: numeric('factor', { precision: 18, scale: 6 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('unit_conversions_org_pair_unique').on(
      table.organizationId,
      table.fromUnitId,
      table.toUnitId,
    ),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('categories_org_code_unique').on(table.organizationId, table.code),
    check('categories_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    productType: text('product_type').notNull(),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    baseUnitId: uuid('base_unit_id')
      .notNull()
      .references(() => units.id),
    purchasePrice: numeric('purchase_price', { precision: 18, scale: 6 }),
    salesPrice: numeric('sales_price', { precision: 18, scale: 6 }),
    currency: text('currency').notNull().default('BDT'),
    inventoryTracking: boolean('inventory_tracking').notNull().default(false),
    barcode: text('barcode'),
    reorderPoint: numeric('reorder_point', { precision: 18, scale: 6 }),
    purchaseUnitId: uuid('purchase_unit_id').references(() => units.id),
    salesUnitId: uuid('sales_unit_id').references(() => units.id),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('products_org_sku_unique').on(table.organizationId, table.sku),
    uniqueIndex('products_org_barcode_unique').on(table.organizationId, table.barcode),
    index('products_org_idx').on(table.organizationId),
    check(
      'products_type_check',
      sql`${table.productType} in ('Raw Material', 'Semi-Finished Product', 'Finished Product', 'Consumable', 'Spare Part', 'Service')`,
    ),
    check('products_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    contacts: jsonb('contacts').$type<ContactEntry[]>().notNull().default(sql`'[]'::jsonb`),
    billingAddress: jsonb('billing_address').$type<AddressValue>().default(sql`'{}'::jsonb`),
    shippingAddress: jsonb('shipping_address').$type<AddressValue>().default(sql`'{}'::jsonb`),
    paymentTerms: text('payment_terms'),
    taxReference: text('tax_reference'),
    creditLimit: numeric('credit_limit', { precision: 18, scale: 6 }),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('customers_org_code_unique').on(table.organizationId, table.code),
    check('customers_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const suppliers = pgTable(
  'suppliers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    contacts: jsonb('contacts').$type<ContactEntry[]>().notNull().default(sql`'[]'::jsonb`),
    address: jsonb('address').$type<AddressValue>().default(sql`'{}'::jsonb`),
    paymentTerms: text('payment_terms'),
    leadTimeNotes: text('lead_time_notes'),
    bankDetails: jsonb('bank_details').$type<BankDetailsValue>(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('suppliers_org_code_unique').on(table.organizationId, table.code),
    check('suppliers_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const warehouses = pgTable(
  'warehouses',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    address: jsonb('address').$type<AddressValue>().default(sql`'{}'::jsonb`),
    notes: text('notes'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('warehouses_org_code_unique').on(table.organizationId, table.code),
    check('warehouses_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const locations = pgTable(
  'locations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('locations_org_warehouse_code_unique').on(
      table.organizationId,
      table.warehouseId,
      table.code,
    ),
    check('locations_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const stockBalances = pgTable(
  'stock_balances',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'cascade' }),
    onHand: numeric('on_hand', { precision: 18, scale: 6 }).notNull().default('0'),
    reserved: numeric('reserved', { precision: 18, scale: 6 }).notNull().default('0'),
    averageCost: numeric('average_cost', { precision: 18, scale: 6 }).notNull().default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('stock_balances_org_product_warehouse_unique').on(
      table.organizationId,
      table.productId,
      table.warehouseId,
    ),
  ],
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'cascade' }),
    movementType: text('movement_type').notNull(),
    direction: text('direction').notNull(),
    quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
    unitCost: numeric('unit_cost', { precision: 18, scale: 6 }),
    balanceAfter: numeric('balance_after', { precision: 18, scale: 6 }).notNull(),
    movementDate: timestamp('movement_date', { withTimezone: true }).notNull(),
    sourceType: text('source_type'),
    sourceReference: text('source_reference'),
    transferReference: text('transfer_reference'),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('stock_movements_org_product_warehouse_idx').on(
      table.organizationId,
      table.productId,
      table.warehouseId,
    ),
    index('stock_movements_org_date_idx').on(table.organizationId, table.movementDate),
    check(
      'stock_movements_type_check',
      sql`${table.movementType} in ('opening_balance', 'purchase_receipt', 'sales_issue', 'production_issue', 'production_receipt', 'transfer_out', 'transfer_in', 'adjustment_in', 'adjustment_out', 'supplier_return', 'customer_return')`,
    ),
    check('stock_movements_direction_check', sql`${table.direction} in ('in', 'out')`),
  ],
);

export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id, { onDelete: 'cascade' }),
    quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
    status: text('status').notNull().default('active'),
    sourceType: text('source_type').notNull(),
    sourceReference: text('source_reference'),
    requestId: text('request_id'),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releaseReason: text('release_reason'),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('reservations_org_request_unique').on(table.organizationId, table.requestId),
    index('reservations_org_status_idx').on(table.organizationId, table.status),
    check(
      'reservations_status_check',
      sql`${table.status} in ('active', 'released', 'fulfilled')`,
    ),
  ],
);

export const documentSequences = pgTable(
  'document_sequences',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    documentType: text('document_type').notNull(),
    prefix: text('prefix').notNull(),
    nextValue: integer('next_value').notNull().default(1),
    resetPolicy: text('reset_policy').notNull().default('never'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('document_sequences_org_type_unique').on(
      table.organizationId,
      table.documentType,
    ),
  ],
);

export const purchaseRequisitions = pgTable(
  'purchase_requisitions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    requesterId: uuid('requester_id').references(() => users.id, { onDelete: 'set null' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    neededDate: timestamp('needed_date', { withTimezone: true }),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    rejectedReason: text('rejected_reason'),
    purchaseOrderId: uuid('purchase_order_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('purchase_requisitions_org_number_unique').on(table.organizationId, table.number),
    check(
      'purchase_requisitions_status_check',
      sql`${table.status} in ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONVERTED', 'CANCELLED')`,
    ),
  ],
);

export const purchaseRequisitionLines = pgTable('purchase_requisition_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  requisitionId: uuid('requisition_id')
    .notNull()
    .references(() => purchaseRequisitions.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    requisitionId: uuid('requisition_id').references(() => purchaseRequisitions.id, {
      onDelete: 'set null',
    }),
    orderDate: timestamp('order_date', { withTimezone: true }).notNull(),
    expectedDate: timestamp('expected_date', { withTimezone: true }),
    currency: text('currency').notNull().default('BDT'),
    paymentTerms: text('payment_terms'),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectedReason: text('rejected_reason'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('purchase_orders_org_number_unique').on(table.organizationId, table.number),
    check(
      'purchase_orders_status_check',
      sql`${table.status} in ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CLOSED', 'CANCELLED')`,
    ),
  ],
);

export const purchaseOrderLines = pgTable('purchase_order_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
  receivedQuantity: numeric('received_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  rejectedQuantity: numeric('rejected_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const goodsReceipts = pgTable(
  'goods_receipts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    receiptDate: timestamp('receipt_date', { withTimezone: true }).notNull(),
    sourceType: text('source_type').notNull(),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null',
    }),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('goods_receipts_org_number_unique').on(table.organizationId, table.number),
    check('goods_receipts_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const goodsReceiptLines = pgTable('goods_receipt_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  receiptId: uuid('receipt_id')
    .notNull()
    .references(() => goodsReceipts.id, { onDelete: 'cascade' }),
  purchaseOrderLineId: uuid('purchase_order_line_id').references(() => purchaseOrderLines.id, {
    onDelete: 'set null',
  }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  receivedQuantity: numeric('received_quantity', { precision: 18, scale: 6 }).notNull(),
  acceptedQuantity: numeric('accepted_quantity', { precision: 18, scale: 6 }).notNull(),
  rejectedQuantity: numeric('rejected_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  unitCost: numeric('unit_cost', { precision: 18, scale: 6 }),
  note: text('note'),
});

export const goodsIssues = pgTable(
  'goods_issues',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    issueDate: timestamp('issue_date', { withTimezone: true }).notNull(),
    purpose: text('purpose').notNull(),
    sourceType: text('source_type').notNull(),
    sourceReference: text('source_reference'),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('goods_issues_org_number_unique').on(table.organizationId, table.number),
    check('goods_issues_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
    check('goods_issues_purpose_check', sql`${table.purpose} in ('production', 'customer')`),
  ],
);

export const goodsIssueLines = pgTable('goods_issue_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  issueId: uuid('issue_id')
    .notNull()
    .references(() => goodsIssues.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  note: text('note'),
});

export const supplierBills = pgTable(
  'supplier_bills',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null',
    }),
    billDate: timestamp('bill_date', { withTimezone: true }).notNull(),
    reference: text('reference'),
    status: text('status').notNull().default('DRAFT'),
    acknowledgedVariance: boolean('acknowledged_variance').notNull().default(false),
    total: numeric('total', { precision: 18, scale: 6 }).notNull().default('0'),
    currency: text('currency'),
    baseTotal: numeric('base_total', { precision: 18, scale: 6 }).notNull().default('0'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('supplier_bills_org_number_unique').on(table.organizationId, table.number),
    check('supplier_bills_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const supplierBillLines = pgTable('supplier_bill_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  billId: uuid('bill_id')
    .notNull()
    .references(() => supplierBills.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
  receiptLineId: uuid('receipt_line_id').references(() => goodsReceiptLines.id, {
    onDelete: 'set null',
  }),
  note: text('note'),
});

export const boms = pgTable(
  'boms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    revision: text('revision').notNull(),
    status: text('status').notNull().default('DRAFT'),
    effectiveDate: timestamp('effective_date', { withTimezone: true }),
    notes: text('notes'),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('boms_org_product_revision_unique').on(
      table.organizationId,
      table.productId,
      table.revision,
    ),
    check('boms_status_check', sql`${table.status} in ('DRAFT', 'ACTIVE', 'INACTIVE', 'CANCELLED')`),
  ],
);

export const bomComponents = pgTable('bom_components', {
  id: uuid('id').primaryKey().defaultRandom(),
  bomId: uuid('bom_id')
    .notNull()
    .references(() => boms.id, { onDelete: 'cascade' }),
  componentProductId: uuid('component_product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  scrapPercent: numeric('scrap_percent', { precision: 18, scale: 6 }).notNull().default('0'),
  note: text('note'),
});

export const workOrders = pgTable(
  'work_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id),
    bomId: uuid('bom_id')
      .notNull()
      .references(() => boms.id),
    plannedQuantity: numeric('planned_quantity', { precision: 18, scale: 6 }).notNull(),
    status: text('status').notNull().default('DRAFT'),
    sourceWarehouseId: uuid('source_warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    outputWarehouseId: uuid('output_warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    plannedStartDate: timestamp('planned_start_date', { withTimezone: true }),
    dueDate: timestamp('due_date', { withTimezone: true }),
    notes: text('notes'),
    shortagesAcknowledged: boolean('shortages_acknowledged').notNull().default(false),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('work_orders_org_number_unique').on(table.organizationId, table.number),
    check(
      'work_orders_status_check',
      sql`${table.status} in ('DRAFT', 'RELEASED', 'IN_PROGRESS', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CLOSED', 'ON_HOLD', 'CANCELLED')`,
    ),
  ],
);

export const workOrderRequirements = pgTable('work_order_requirements', {
  id: uuid('id').primaryKey().defaultRandom(),
  workOrderId: uuid('work_order_id')
    .notNull()
    .references(() => workOrders.id, { onDelete: 'cascade' }),
  bomComponentId: uuid('bom_component_id').references(() => bomComponents.id, {
    onDelete: 'set null',
  }),
  componentProductId: uuid('component_product_id')
    .notNull()
    .references(() => products.id),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  issuedQuantity: numeric('issued_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  consumedQuantity: numeric('consumed_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  scrapQuantity: numeric('scrap_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
  scrapReason: text('scrap_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const materialIssues = pgTable(
  'material_issues',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    workOrderId: uuid('work_order_id')
      .notNull()
      .references(() => workOrders.id, { onDelete: 'cascade' }),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    issueDate: timestamp('issue_date', { withTimezone: true }).notNull(),
    reference: text('reference'),
    status: text('status').notNull().default('POSTED'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('material_issues_org_number_unique').on(table.organizationId, table.number),
    check('material_issues_status_check', sql`${table.status} in ('POSTED')`),
  ],
);

export const materialIssueLines = pgTable('material_issue_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  issueId: uuid('issue_id')
    .notNull()
    .references(() => materialIssues.id, { onDelete: 'cascade' }),
  requirementId: uuid('requirement_id')
    .notNull()
    .references(() => workOrderRequirements.id),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitCost: numeric('unit_cost', { precision: 18, scale: 6 }),
});

export const productionOutputs = pgTable('production_outputs', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  workOrderId: uuid('work_order_id')
    .notNull()
    .references(() => workOrders.id, { onDelete: 'cascade' }),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  outputWarehouseId: uuid('output_warehouse_id')
    .notNull()
    .references(() => warehouses.id),
  outputDate: timestamp('output_date', { withTimezone: true }).notNull(),
  reference: text('reference'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const quotations = pgTable(
  'quotations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    quotationDate: timestamp('quotation_date', { withTimezone: true }).notNull(),
    validUntil: timestamp('valid_until', { withTimezone: true }),
    currency: text('currency').notNull().default('BDT'),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    salesOrderId: uuid('sales_order_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('quotations_org_number_unique').on(table.organizationId, table.number),
    check(
      'quotations_status_check',
      sql`${table.status} in ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONVERTED', 'CANCELLED')`,
    ),
  ],
);

export const quotationLines = pgTable('quotation_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  quotationId: uuid('quotation_id')
    .notNull()
    .references(() => quotations.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
});

export const salesOrders = pgTable(
  'sales_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    quotationId: uuid('quotation_id').references(() => quotations.id, { onDelete: 'set null' }),
    orderDate: timestamp('order_date', { withTimezone: true }).notNull(),
    requestedDate: timestamp('requested_date', { withTimezone: true }),
    deliveryAddress: jsonb('delivery_address').$type<AddressValue>().default(sql`'{}'::jsonb`),
    currency: text('currency').notNull().default('BDT'),
    baseTotal: numeric('base_total', { precision: 18, scale: 6 }).notNull().default('0'),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sales_orders_org_number_unique').on(table.organizationId, table.number),
    check(
      'sales_orders_status_check',
      sql`${table.status} in ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED', 'CONFIRMED', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CLOSED', 'CANCELLED')`,
    ),
  ],
);

export const salesOrderLines = pgTable('sales_order_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => salesOrders.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
  deliveredQuantity: numeric('delivered_quantity', { precision: 18, scale: 6 }).notNull().default('0'),
});

export const deliveries = pgTable(
  'deliveries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    salesOrderId: uuid('sales_order_id')
      .notNull()
      .references(() => salesOrders.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    deliveryDate: timestamp('delivery_date', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('deliveries_org_number_unique').on(table.organizationId, table.number),
    check('deliveries_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const deliveryLines = pgTable('delivery_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  deliveryId: uuid('delivery_id')
    .notNull()
    .references(() => deliveries.id, { onDelete: 'cascade' }),
  salesOrderLineId: uuid('sales_order_line_id')
    .notNull()
    .references(() => salesOrderLines.id),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id')
    .notNull()
    .references(() => units.id),
});

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    accountType: text('account_type').notNull(),
    parentId: uuid('parent_id').references((): AnyPgColumn => accounts.id, { onDelete: 'set null' }),
    cashBank: boolean('cash_bank').notNull().default(false),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('accounts_org_code_unique').on(table.organizationId, table.code),
    check(
      'accounts_type_check',
      sql`${table.accountType} in ('Asset', 'Liability', 'Equity', 'Revenue', 'Expense')`,
    ),
    check('accounts_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const accountingPeriods = pgTable(
  'accounting_periods',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    startDate: timestamp('start_date', { withTimezone: true }).notNull(),
    endDate: timestamp('end_date', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('OPEN'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('accounting_periods_org_code_unique').on(table.organizationId, table.code),
    check('accounting_periods_status_check', sql`${table.status} in ('OPEN', 'CLOSED')`),
  ],
);

export const journals = pgTable(
  'journals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    postingDate: timestamp('posting_date', { withTimezone: true }).notNull(),
    description: text('description'),
    status: text('status').notNull().default('DRAFT'),
    sourceType: text('source_type'),
    sourceId: uuid('source_id'),
    reversalOfId: uuid('reversal_of_id').references((): AnyPgColumn => journals.id, { onDelete: 'set null' }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('journals_org_number_unique').on(table.organizationId, table.number),
    uniqueIndex('journals_org_source_unique').on(
      table.organizationId,
      table.sourceType,
      table.sourceId,
    ),
    check('journals_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const journalLines = pgTable('journal_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  journalId: uuid('journal_id')
    .notNull()
    .references(() => journals.id, { onDelete: 'cascade' }),
  accountId: uuid('account_id')
    .notNull()
    .references(() => accounts.id),
  debit: numeric('debit', { precision: 18, scale: 6 }).notNull().default('0'),
  credit: numeric('credit', { precision: 18, scale: 6 }).notNull().default('0'),
  memo: text('memo'),
});

export const salesInvoices = pgTable(
  'sales_invoices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    deliveryId: uuid('delivery_id').references(() => deliveries.id, { onDelete: 'set null' }),
    salesOrderId: uuid('sales_order_id').references(() => salesOrders.id, { onDelete: 'set null' }),
    invoiceDate: timestamp('invoice_date', { withTimezone: true }).notNull(),
    dueDate: timestamp('due_date', { withTimezone: true }),
    status: text('status').notNull().default('DRAFT'),
    journalId: uuid('journal_id').references(() => journals.id, { onDelete: 'set null' }),
    total: numeric('total', { precision: 18, scale: 6 }).notNull().default('0'),
    currency: text('currency'),
    baseTotal: numeric('base_total', { precision: 18, scale: 6 }).notNull().default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sales_invoices_org_number_unique').on(table.organizationId, table.number),
    check('sales_invoices_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const salesInvoiceLines = pgTable('sales_invoice_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => salesInvoices.id, { onDelete: 'cascade' }),
  deliveryLineId: uuid('delivery_line_id').references(() => deliveryLines.id, { onDelete: 'set null' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
});

export const customerReceipts = pgTable(
  'customer_receipts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    receiptDate: timestamp('receipt_date', { withTimezone: true }).notNull(),
    amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
    currency: text('currency').notNull().default('BDT'),
    baseAmount: numeric('base_amount', { precision: 18, scale: 6 }).notNull().default('0'),
    cashAccountId: uuid('cash_account_id')
      .notNull()
      .references(() => accounts.id),
    unallocatedAmount: numeric('unallocated_amount', { precision: 18, scale: 6 }).notNull().default('0'),
    status: text('status').notNull().default('DRAFT'),
    journalId: uuid('journal_id').references(() => journals.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('customer_receipts_org_number_unique').on(table.organizationId, table.number),
    check('customer_receipts_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const receiptAllocations = pgTable('receipt_allocations', {
  id: uuid('id').primaryKey().defaultRandom(),
  receiptId: uuid('receipt_id')
    .notNull()
    .references(() => customerReceipts.id, { onDelete: 'cascade' }),
  invoiceId: uuid('invoice_id')
    .notNull()
    .references(() => salesInvoices.id),
  amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
});

export const supplierPayments = pgTable(
  'supplier_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    paymentDate: timestamp('payment_date', { withTimezone: true }).notNull(),
    amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
    currency: text('currency').notNull().default('BDT'),
    baseAmount: numeric('base_amount', { precision: 18, scale: 6 }).notNull().default('0'),
    cashAccountId: uuid('cash_account_id')
      .notNull()
      .references(() => accounts.id),
    unallocatedAmount: numeric('unallocated_amount', { precision: 18, scale: 6 }).notNull().default('0'),
    status: text('status').notNull().default('DRAFT'),
    journalId: uuid('journal_id').references(() => journals.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('supplier_payments_org_number_unique').on(table.organizationId, table.number),
    check('supplier_payments_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const supplierPaymentAllocations = pgTable('supplier_payment_allocations', {
  id: uuid('id').primaryKey().defaultRandom(),
  paymentId: uuid('payment_id')
    .notNull()
    .references(() => supplierPayments.id, { onDelete: 'cascade' }),
  billId: uuid('bill_id')
    .notNull()
    .references(() => supplierBills.id),
  amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
});

export const financeSettings = pgTable('finance_settings', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' })
    .unique(),
  arAccountId: uuid('ar_account_id').references(() => accounts.id),
  revenueAccountId: uuid('revenue_account_id').references(() => accounts.id),
  taxAccountId: uuid('tax_account_id').references(() => accounts.id),
  cashAccountId: uuid('cash_account_id').references(() => accounts.id),
  apAccountId: uuid('ap_account_id').references(() => accounts.id),
  expenseAccountId: uuid('expense_account_id').references(() => accounts.id),
  inventoryAccountId: uuid('inventory_account_id').references(() => accounts.id),
});

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: uuid('entity_id'),
    dedupeKey: text('dedupe_key'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('notifications_user_dedupe_unique').on(
      table.organizationId,
      table.userId,
      table.dedupeKey,
    ),
    index('notifications_user_read_idx').on(table.userId, table.readAt),
  ],
);

export const transfers = pgTable(
  'transfers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    sourceWarehouseId: uuid('source_warehouse_id').notNull().references(() => warehouses.id),
    destinationWarehouseId: uuid('destination_warehouse_id').notNull().references(() => warehouses.id),
    transferDate: timestamp('transfer_date', { withTimezone: true }).notNull(),
    notes: text('notes'),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('transfers_org_number_unique').on(table.organizationId, table.number),
    check('transfers_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const transferLines = pgTable('transfer_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  transferId: uuid('transfer_id').notNull().references(() => transfers.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitId: uuid('unit_id').notNull().references(() => units.id),
});

export const stockAdjustments = pgTable(
  'stock_adjustments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    warehouseId: uuid('warehouse_id').notNull().references(() => warehouses.id),
    adjustmentDate: timestamp('adjustment_date', { withTimezone: true }).notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('stock_adjustments_org_number_unique').on(table.organizationId, table.number),
    check('stock_adjustments_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const adjustmentLines = pgTable('adjustment_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  adjustmentId: uuid('adjustment_id').notNull().references(() => stockAdjustments.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
});

export const stockCounts = pgTable(
  'stock_counts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    number: text('number').notNull(),
    warehouseId: uuid('warehouse_id').notNull().references(() => warehouses.id),
    countDate: timestamp('count_date', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('stock_counts_org_number_unique').on(table.organizationId, table.number),
    check('stock_counts_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const countLines = pgTable('count_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  countId: uuid('count_id').notNull().references(() => stockCounts.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id),
  systemQuantity: numeric('system_quantity', { precision: 18, scale: 6 }).notNull(),
  countedQuantity: numeric('counted_quantity', { precision: 18, scale: 6 }).notNull(),
});

export const paymentTerms = pgTable(
  'payment_terms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('payment_terms_org_code_unique').on(table.organizationId, table.code),
    check('payment_terms_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const taxRates = pgTable(
  'tax_rates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    rate: numeric('rate', { precision: 18, scale: 6 }).notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('tax_rates_org_code_unique').on(table.organizationId, table.code),
    check('tax_rates_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const cashBankAccounts = pgTable(
  'cash_bank_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    accountType: text('account_type').notNull(),
    currency: text('currency').notNull().default('BDT'),
    openingBalance: numeric('opening_balance', { precision: 18, scale: 6 }).notNull().default('0'),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('cash_bank_accounts_org_code_unique').on(table.organizationId, table.code),
    check('cash_bank_accounts_type_check', sql`${table.accountType} in ('Cash', 'Bank')`),
    check('cash_bank_accounts_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const customerReturns = pgTable(
  'customer_returns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    deliveryId: uuid('delivery_id').references(() => deliveries.id, { onDelete: 'set null' }),
    invoiceId: uuid('invoice_id').references(() => salesInvoices.id, { onDelete: 'set null' }),
    returnDate: timestamp('return_date', { withTimezone: true }).notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    creditNoteId: uuid('credit_note_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('customer_returns_org_number_unique').on(table.organizationId, table.number),
    check('customer_returns_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const customerReturnLines = pgTable('customer_return_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  returnId: uuid('return_id')
    .notNull()
    .references(() => customerReturns.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
});

export const creditNotes = pgTable(
  'credit_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    customerReturnId: uuid('customer_return_id').references(() => customerReturns.id, {
      onDelete: 'set null',
    }),
    invoiceId: uuid('invoice_id').references(() => salesInvoices.id, { onDelete: 'set null' }),
    creditDate: timestamp('credit_date', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('DRAFT'),
    journalId: uuid('journal_id').references(() => journals.id, { onDelete: 'set null' }),
    total: numeric('total', { precision: 18, scale: 6 }).notNull().default('0'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('credit_notes_org_number_unique').on(table.organizationId, table.number),
    check('credit_notes_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const creditNoteLines = pgTable('credit_note_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  creditNoteId: uuid('credit_note_id')
    .notNull()
    .references(() => creditNotes.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
  unitPrice: numeric('unit_price', { precision: 18, scale: 6 }).notNull(),
  lineTotal: numeric('line_total', { precision: 18, scale: 6 }).notNull(),
});

export const supplierReturns = pgTable(
  'supplier_returns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    number: text('number').notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    warehouseId: uuid('warehouse_id')
      .notNull()
      .references(() => warehouses.id),
    receiptId: uuid('receipt_id').references(() => goodsReceipts.id, { onDelete: 'set null' }),
    returnDate: timestamp('return_date', { withTimezone: true }).notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('DRAFT'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('supplier_returns_org_number_unique').on(table.organizationId, table.number),
    check('supplier_returns_status_check', sql`${table.status} in ('DRAFT', 'POSTED', 'CANCELLED')`),
  ],
);

export const supplierReturnLines = pgTable('supplier_return_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  returnId: uuid('return_id')
    .notNull()
    .references(() => supplierReturns.id, { onDelete: 'cascade' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: numeric('quantity', { precision: 18, scale: 6 }).notNull(),
});

export const exchangeRates = pgTable(
  'exchange_rates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    fromCurrency: text('from_currency').notNull(),
    toCurrency: text('to_currency').notNull(),
    rate: numeric('rate', { precision: 18, scale: 6 }).notNull(),
    effectiveDate: timestamp('effective_date', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('exchange_rates_org_pair_unique').on(
      table.organizationId,
      table.fromCurrency,
      table.toCurrency,
    ),
    check('exchange_rates_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const bankReconciliations = pgTable(
  'bank_reconciliations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'set null' }),
    cashBankAccountId: uuid('cash_bank_account_id')
      .notNull()
      .references(() => cashBankAccounts.id),
    openingBalance: numeric('opening_balance', { precision: 18, scale: 6 }).notNull().default('0'),
    statementBalance: numeric('statement_balance', { precision: 18, scale: 6 }).notNull().default('0'),
    difference: numeric('difference', { precision: 18, scale: 6 }).notNull().default('0'),
    status: text('status').notNull().default('OPEN'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('bank_reconciliations_status_check', sql`${table.status} in ('OPEN', 'RECONCILED')`),
  ],
);

export const bankReconciliationLines = pgTable('bank_reconciliation_lines', {
  id: uuid('id').primaryKey().defaultRandom(),
  reconciliationId: uuid('reconciliation_id')
    .notNull()
    .references(() => bankReconciliations.id, { onDelete: 'cascade' }),
  lineDate: timestamp('line_date', { withTimezone: true }).notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
  journalId: uuid('journal_id').references(() => journals.id, { onDelete: 'set null' }),
});

export const customerContacts = pgTable('customer_contacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  customerId: uuid('customer_id')
    .notNull()
    .references(() => customers.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  role: text('role'),
  email: text('email'),
  phone: text('phone'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const customerActivities = pgTable('customer_activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  customerId: uuid('customer_id')
    .notNull()
    .references(() => customers.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  activityDate: timestamp('activity_date', { withTimezone: true }).notNull(),
  summary: text('summary').notNull(),
  followUpDate: timestamp('follow_up_date', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const employees = pgTable(
  'employees',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    email: text('email'),
    department: text('department'),
    title: text('title'),
    manager: text('manager'),
    hireDate: timestamp('hire_date', { withTimezone: true }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('employees_org_code_unique').on(table.organizationId, table.code),
    check('employees_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const fixedAssets = pgTable(
  'fixed_assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    category: text('category'),
    cost: numeric('cost', { precision: 18, scale: 6 }).notNull(),
    acquisitionDate: timestamp('acquisition_date', { withTimezone: true }).notNull(),
    usefulLifeMonths: integer('useful_life_months').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('fixed_assets_org_code_unique').on(table.organizationId, table.code),
    check('fixed_assets_status_check', sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const consolidationGroups = pgTable(
  'consolidation_groups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    groupCurrency: text('group_currency').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('consolidation_groups_org_idx').on(table.organizationId)],
);

export const consolidationGroupMembers = pgTable(
  'consolidation_group_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => consolidationGroups.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('consolidation_group_members_unique').on(table.groupId, table.organizationId),
  ],
);

export const statutoryFilings = pgTable(
  'statutory_filings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    period: text('period').notNull(),
    status: text('status').notNull().default('DRAFT'),
    summary: jsonb('summary').$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('statutory_filings_org_type_period_unique').on(
      table.organizationId,
      table.type,
      table.period,
    ),
    check('statutory_filings_type_check', sql`${table.type} in ('vat', 'tds')`),
    check('statutory_filings_status_check', sql`${table.status} in ('DRAFT', 'REVIEWED')`),
  ],
);

export const loginIpAttempts = pgTable('login_ip_attempts', {
  ipHash: text('ip_hash').primaryKey(),
  attempts: integer('attempts').notNull().default(0),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const attachments = pgTable('attachments', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  uploadedBy: uuid('uploaded_by').notNull().references(() => users.id),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  storagePath: text('storage_path').notNull(),
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const reportSubscriptions = pgTable('report_subscriptions', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id').notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  report: text('report').notNull(),
  frequency: text('frequency').notNull(),
  recipients: jsonb('recipients').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  status: text('status').notNull().default('active'),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mfaSettings = pgTable('mfa_settings', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  secret: text('secret').notNull(),
  enabledAt: timestamp('enabled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mfaRecoveryCodes = pgTable('mfa_recovery_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull().unique(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

export const emailSettings = pgTable(
  'email_settings',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .primaryKey()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    host: text('host').notNull().default('localhost'),
    port: integer('port').notNull().default(1025),
    fromAddress: text('from_address').notNull().default('no-reply@forgerp.local'),
    secure: boolean('secure').notNull().default(false),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('email_settings_status_check', sql`${table.status} in ('active', 'inactive')`)],
);

export const emailDeliveries = pgTable('email_deliveries', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizationId: uuid('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  toAddress: text('to_address').notNull(),
  subject: text('subject').notNull(),
  template: text('template').notNull(),
  status: text('status').notNull().default('PENDING'),
  attempts: integer('attempts').notNull().default(0),
  lastError: text('last_error'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const paymentRequests = pgTable(
  'payment_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => salesInvoices.id, { onDelete: 'cascade' }),
    amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    status: text('status').notNull().default('PENDING'),
    scenario: text('scenario').notNull().default('success'),
    provider: text('provider').notNull().default('mock_payment'),
    providerReference: text('provider_reference').notNull().unique(),
    providerTrxId: text('provider_trx_id'),
    checkoutUrl: text('checkout_url'),
    callbackTokenHash: text('callback_token_hash'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    receiptId: uuid('receipt_id'),
    journalId: uuid('journal_id'),
    meta: jsonb('meta').$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    succeededAt: timestamp('succeeded_at', { withTimezone: true }),
    failedAt: timestamp('failed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('payment_requests_org_idempotency_unique').on(table.organizationId, table.idempotencyKey),
    index('payment_requests_org_created_idx').on(table.organizationId, table.createdAt),
    index('payment_requests_callback_token_idx').on(table.callbackTokenHash),
    check(
      'payment_requests_status_check',
      sql`${table.status} in ('PENDING', 'AWAITING_CONFIRMATION', 'SUCCEEDED', 'FAILED', 'TIMED_OUT')`,
    ),
    check(
      'payment_requests_scenario_check',
      sql`${table.scenario} in ('success', 'pending', 'failure', 'timeout', 'hosted')`,
    ),
    check(
      'payment_requests_provider_check',
      sql`${table.provider} in ('mock_payment', 'paystation_sim')`,
    ),
  ],
);

export const integrationEvents = pgTable(
  'integration_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    eventId: text('event_id').notNull().unique(),
    provider: text('provider').notNull().default('mock_payment'),
    providerReference: text('provider_reference').notNull(),
    eventType: text('event_type').notNull(),
    signatureValid: boolean('signature_valid').notNull().default(false),
    processingStatus: text('processing_status').notNull(),
    attempts: integer('attempts').notNull().default(0),
    payload: jsonb('payload').$type<Record<string, string>>().notNull().default({}),
    result: text('result').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('integration_events_org_created_idx').on(table.organizationId, table.createdAt),
    check(
      'integration_events_status_check',
      sql`${table.processingStatus} in ('ACCEPTED', 'DUPLICATE_IGNORED', 'REJECTED_INVALID_SIGNATURE', 'REJECTED_UNKNOWN_REFERENCE', 'REJECTED_STATE', 'REJECTED_MISMATCH')`,
    ),
  ],
);

export const smsDeliveries = pgTable(
  'sms_deliveries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull().default('none'),
    invoiceId: uuid('invoice_id').references(() => salesInvoices.id, { onDelete: 'set null' }),
    paymentRequestId: uuid('payment_request_id').references(() => paymentRequests.id, { onDelete: 'set null' }),
    recipient: text('recipient').notNull(),
    template: text('template').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('PENDING'),
    providerReference: text('provider_reference'),
    idempotencyKey: text('idempotency_key').notNull(),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    responseMeta: jsonb('response_meta').$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sms_deliveries_org_idempotency_unique').on(table.organizationId, table.idempotencyKey),
    index('sms_deliveries_org_created_idx').on(table.organizationId, table.createdAt),
    check(
      'sms_deliveries_status_check',
      sql`${table.status} in ('PENDING', 'SENT', 'FAILED', 'SKIPPED')`,
    ),
  ],
);

export const demoWorkspaces = pgTable(
  'demo_workspaces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .unique()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('ACTIVE'),
    createdIpHash: text('created_ip_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cleanedAt: timestamp('cleaned_at', { withTimezone: true }),
  },
  (table) => [
    check('demo_workspaces_status_check', sql`${table.status} in ('ACTIVE', 'EXPIRED', 'CLEANED')`),
  ],
);

export const demoSessions = pgTable(
  'demo_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => demoWorkspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    rolePreset: text('role_preset').notNull(),
    sessionTokenHash: text('session_token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => [index('demo_sessions_workspace_idx').on(table.workspaceId)],
);

export type UserRecord = typeof users.$inferSelect;
export type OrganizationRecord = typeof organizations.$inferSelect;
export type MembershipRecord = typeof memberships.$inferSelect;
export type RoleRecord = typeof roles.$inferSelect;
export type SessionRecord = typeof sessions.$inferSelect;
