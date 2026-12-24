import { and, eq } from 'drizzle-orm';
import { db } from './client';
import {
  memberships,
  membershipRoles,
  organizations,
  products,
  roles,
  users,
  warehouses,
  branches,
  accounts,
  accountingPeriods,
  financeSettings,
  customers,
  suppliers,
  units,
  cashBankAccounts,
  exchangeRates,
  customerContacts,
  customerActivities,
  employees,
  fixedAssets,
} from './schema';
import { STARTER_ROLES } from '../modules/access/starter-roles';
import { AuditService } from '../modules/access/audit.service';
import { StockService } from '../modules/inventory/stock.service';
import { BomsService } from '../modules/manufacturing/boms.service';
import { WorkOrdersService } from '../modules/manufacturing/work-orders.service';
import { MaterialIssuesService } from '../modules/manufacturing/material-issues.service';
import { ProductionOutputsService } from '../modules/manufacturing/production-outputs.service';
import { PurchaseOrdersService } from '../modules/procurement/purchase-orders.service';
import { GoodsReceiptsService } from '../modules/procurement/goods-receipts.service';
import { SalesOrdersService } from '../modules/sales/sales-orders.service';
import { DeliveriesService } from '../modules/sales/deliveries.service';
import { InvoicesService } from '../modules/finance/invoices.service';
import { ReceiptsService } from '../modules/finance/receipts.service';
import { JournalsService } from '../modules/finance/journals.service';
export interface SeedTemplateOptions {
  passwordHash: string;
  includeLocalDemoUsers?: boolean;
}

/** Idempotently populate the Northstar Furniture Works story for any organization. */
export async function seedNorthstarOrganization(
  organization: typeof organizations.$inferSelect,
  admin: typeof users.$inferSelect,
  options: SeedTemplateOptions,
) {
  const [existingRole] = await db.select({ id: roles.id }).from(roles).where(eq(roles.organizationId, organization.id)).limit(1);
  if (!existingRole) {
    await db.insert(roles).values(
      Object.entries(STARTER_ROLES).map(([name, permissions]) => ({
        organizationId: organization.id,
        name,
        description: `Starter role: ${name}`,
        permissions,
      })),
    );

    await db.insert(branches).values({
      organizationId: organization.id,
      code: 'MAIN',
      name: 'Main',
      isDefault: true,
      status: 'active',
    });
  }

  for (const [code, name] of [
    ['RAW', 'Raw Materials'],
    ['FG', 'Finished Goods'],
  ]) {
    const [existingWarehouse] = await db
      .select({ id: warehouses.id })
      .from(warehouses)
      .where(and(eq(warehouses.organizationId, organization.id), eq(warehouses.code, code)))
      .limit(1);
    if (!existingWarehouse) {
      await db.insert(warehouses).values({ organizationId: organization.id, code, name });
    }
  }

  const accountIds = new Map<string, string>();
  for (const [code, name, accountType] of [
    ['CASH', 'Cash and Bank', 'Asset'],
    ['AR', 'Accounts Receivable', 'Asset'],
    ['INV', 'Inventory', 'Asset'],
    ['AP', 'Accounts Payable', 'Liability'],
    ['TAX', 'Tax Payable', 'Liability'],
    ['EQ', 'Owner Equity', 'Equity'],
    ['REV', 'Sales Revenue', 'Revenue'],
    ['EXP', 'Operating Expenses', 'Expense'],
  ] as const) {
    const [existing] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, organization.id), eq(accounts.code, code)))
      .limit(1);
    if (existing) {
      accountIds.set(code, existing.id);
    } else {
      const [created] = await db
        .insert(accounts)
        .values({ organizationId: organization.id, code, name, accountType })
        .returning();
      accountIds.set(code, created.id);
    }
  }

  const ensurePeriod = async (code: string, startDate: Date, endDate: Date) => {
    const [existing] = await db
      .select({ id: accountingPeriods.id })
      .from(accountingPeriods)
      .where(and(eq(accountingPeriods.organizationId, organization.id), eq(accountingPeriods.code, code)))
      .limit(1);
    if (!existing) {
      await db.insert(accountingPeriods).values({
        organizationId: organization.id,
        code,
        startDate,
        endDate,
      });
    }
  };
  await ensurePeriod('2026-11', new Date('2026-11-01'), new Date('2026-11-30'));
  // Keep an open period for the current month so interactive demo actions can post today.
  const now = new Date();
  const currentCode = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  if (currentCode !== '2026-11') {
    await ensurePeriod(
      currentCode,
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)),
    );
  }

  const [existingSettings] = await db
    .select({ id: financeSettings.id })
    .from(financeSettings)
    .where(eq(financeSettings.organizationId, organization.id))
    .limit(1);
  if (!existingSettings) {
    await db.insert(financeSettings).values({
      organizationId: organization.id,
      arAccountId: accountIds.get('AR') ?? null,
      revenueAccountId: accountIds.get('REV') ?? null,
      taxAccountId: accountIds.get('TAX') ?? null,
      cashAccountId: accountIds.get('CASH') ?? null,
      apAccountId: accountIds.get('AP') ?? null,
      expenseAccountId: accountIds.get('EXP') ?? null,
      inventoryAccountId: accountIds.get('INV') ?? null,
    });
  }

  const [existingMembership] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.organizationId, organization.id), eq(memberships.userId, admin.id)))
    .limit(1);

  if (!existingMembership) {
    const [membership] = await db
      .insert(memberships)
      .values({ organizationId: organization.id, userId: admin.id, status: 'active' })
      .returning();

    const [ownerRole] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.organizationId, organization.id), eq(roles.name, 'Organization Owner')))
      .limit(1);
    if (!ownerRole) throw new Error('Organization Owner role missing after seeding');

    await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: ownerRole.id });
  }

  const demoUsers = options.includeLocalDemoUsers === false ? [] : [
    { email: 'warehouse@forgerp.local', fullName: 'Warehouse Officer', roleName: 'Warehouse' },
    { email: 'viewer@forgerp.local', fullName: 'Management Viewer', roleName: 'Management Viewer' },
  ];
  for (const demo of demoUsers) {
    let [user] = await db.select().from(users).where(eq(users.email, demo.email)).limit(1);
    if (!user) {
      [user] = await db
        .insert(users)
        .values({
          email: demo.email,
          passwordHash: options.passwordHash,
          fullName: demo.fullName,
          status: 'active',
        })
        .returning();
    }

    let [membership] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.organizationId, organization.id), eq(memberships.userId, user.id)))
      .limit(1);
    if (!membership) {
      [membership] = await db
        .insert(memberships)
        .values({ organizationId: organization.id, userId: user.id, status: 'active' })
        .returning();
    }

    const [role] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.organizationId, organization.id), eq(roles.name, demo.roleName)))
      .limit(1);
    if (!role) throw new Error(`Starter role ${demo.roleName} missing after seeding`);

    const [assignment] = await db
      .select({ membershipId: membershipRoles.membershipId })
      .from(membershipRoles)
      .where(
        and(
          eq(membershipRoles.membershipId, membership.id),
          eq(membershipRoles.roleId, role.id),
        ),
      )
      .limit(1);
    if (!assignment) {
      await db
        .insert(membershipRoles)
        .values({ membershipId: membership.id, roleId: role.id });
    }
  }

  const [demoDesk] = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.organizationId, organization.id), eq(products.sku, 'DEMO-DESK')))
    .limit(1);

  if (!demoDesk) {
    const audit = new AuditService(db);
    const stock = new StockService(db, audit);
    const journals = new JournalsService(db, audit);
    const boms = new BomsService(db, audit);
    const workOrders = new WorkOrdersService(db, audit, stock);
    const issues = new MaterialIssuesService(db, audit, stock);
    const outputs = new ProductionOutputsService(db, audit, stock);
    const purchaseOrders = new PurchaseOrdersService(db, audit);
    const goodsReceipts = new GoodsReceiptsService(db, audit, stock, purchaseOrders);
    const salesOrders = new SalesOrdersService(db, audit, stock);
    const deliveries = new DeliveriesService(db, audit, stock, salesOrders);
    const invoices = new InvoicesService(db, audit, journals);
    const customerReceipts = new ReceiptsService(db, audit, journals);
    const actor = {
      userId: admin.id,
      email: admin.email,
      sessionId: '00000000-0000-4000-8000-000000000000',
      activeOrganizationId: organization.id,
      membershipId: null,
      branchId: null,
      mustChangePassword: false,
      permissions: [...STARTER_ROLES['Organization Owner']],
    };

    let [unit] = await db
      .select()
      .from(units)
      .where(and(eq(units.organizationId, organization.id), eq(units.code, 'PCS')))
      .limit(1);
    if (!unit) {
      [unit] = await db
        .insert(units)
        .values({ organizationId: organization.id, code: 'PCS', name: 'Piece' })
        .returning();
    }
    const ensureProduct = async (sku: string, name: string, productType: string) => {
      const [existing] = await db
        .select()
        .from(products)
        .where(and(eq(products.organizationId, organization.id), eq(products.sku, sku)))
        .limit(1);
      if (existing) return existing;
      const [created] = await db
        .insert(products)
        .values({ organizationId: organization.id, sku, name, productType, baseUnitId: unit.id })
        .returning();
      return created;
    };
    const board = await ensureProduct('DEMO-BOARD', 'Wooden board', 'Raw Material');
    const screw = await ensureProduct('DEMO-SCREW', 'Screw', 'Raw Material');
    const desk = await ensureProduct('DEMO-DESK', 'Office Desk', 'Finished Product');
    const ensureSupplier = async () => {
      const [existing] = await db
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.organizationId, organization.id), eq(suppliers.code, 'DEMO-SUP')))
        .limit(1);
      if (existing) return existing;
      const [created] = await db
        .insert(suppliers)
        .values({ organizationId: organization.id, code: 'DEMO-SUP', name: 'Demo Supplier' })
        .returning();
      return created;
    };
    const ensureCustomer = async () => {
      const [existing] = await db
        .select()
        .from(customers)
        .where(and(eq(customers.organizationId, organization.id), eq(customers.code, 'DEMO-CUST')))
        .limit(1);
      if (existing) return existing;
      const [created] = await db
        .insert(customers)
        .values({ organizationId: organization.id, code: 'DEMO-CUST', name: 'Demo Customer' })
        .returning();
      return created;
    };
    const supplier = await ensureSupplier();
    const customer = await ensureCustomer();
    const warehouse = await db
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.organizationId, organization.id), eq(warehouses.code, 'RAW')))
      .limit(1);
    const rawWarehouse = warehouse[0];

    await stock.postOpeningBalance(organization.id, {
      productId: board.id, warehouseId: rawWarehouse.id, quantity: '100', unitCost: '10', movementDate: '2026-11-01',
    }, actor);
    await stock.postOpeningBalance(organization.id, {
      productId: screw.id, warehouseId: rawWarehouse.id, quantity: '1000', unitCost: '1', movementDate: '2026-11-01',
    }, actor);

    const bom = await boms.create(organization.id, {
      productId: desk.id,
      components: [
        { componentProductId: board.id, quantity: '2', unitId: unit.id },
        { componentProductId: screw.id, quantity: '20', unitId: unit.id },
      ],
    }, actor);
    await boms.activate(organization.id, bom.id, actor);

    const workOrder = await workOrders.create(organization.id, {
      productId: desk.id,
      bomId: bom.id,
      plannedQuantity: '5',
      sourceWarehouseId: rawWarehouse.id,
      outputWarehouseId: rawWarehouse.id,
      plannedStartDate: '2026-11-10',
      dueDate: '2026-11-20',
    }, actor);
    await workOrders.release(organization.id, workOrder.id, {}, actor);
    await workOrders.start(organization.id, workOrder.id, actor);
    const woDetail = await workOrders.get(organization.id, workOrder.id);
    const boardReq = woDetail.requirements.find((line) => line.componentProductId === board.id)!;
    await issues.issue(organization.id, workOrder.id, {
      warehouseId: rawWarehouse.id, issueDate: '2026-11-15',
      lines: [{ requirementId: boardReq.id, quantity: '10' }],
    }, actor);
    await outputs.record(organization.id, workOrder.id, { quantity: '5', outputDate: '2026-11-20' }, actor);

    const po = await purchaseOrders.create(organization.id, {
      supplierId: supplier.id,
      warehouseId: rawWarehouse.id,
      orderDate: '2026-11-05',
      expectedDate: '2026-11-12',
      lines: [{ productId: board.id, quantity: '20', unitId: unit.id, unitPrice: '10' }],
    }, actor);
    await purchaseOrders.submit(organization.id, po.id, actor);
    await purchaseOrders.approve(organization.id, po.id, actor);
    await purchaseOrders.markSent(organization.id, po.id, actor);
    const grn = await goodsReceipts.create(organization.id, {
      warehouseId: rawWarehouse.id,
      receiptDate: '2026-11-12',
      sourceType: 'purchase_order',
      purchaseOrderId: po.id,
      lines: [{ purchaseOrderLineId: (await purchaseOrders.get(organization.id, po.id)).lines[0].id, productId: board.id, receivedQuantity: '20', acceptedQuantity: '20', rejectedQuantity: '0', unitCost: '10' }],
    }, actor);
    await goodsReceipts.post(organization.id, grn.id, actor);

    const so = await salesOrders.create(organization.id, {
      customerId: customer.id,
      warehouseId: rawWarehouse.id,
      orderDate: '2026-11-21',
      lines: [{ productId: desk.id, quantity: '3', unitId: unit.id, unitPrice: '150' }],
    }, actor);
    await salesOrders.submit(organization.id, so.id, actor);
    await salesOrders.approve(organization.id, so.id, actor);
    await salesOrders.confirm(organization.id, so.id, actor);
    const soDetail = await salesOrders.get(organization.id, so.id);
    const delivery = await deliveries.create(organization.id, {
      salesOrderId: so.id,
      warehouseId: rawWarehouse.id,
      deliveryDate: '2026-11-25',
      lines: [{ salesOrderLineId: soDetail.lines[0].id, quantity: '3' }],
    }, actor);
    await deliveries.post(organization.id, delivery.id, actor);
    const postedDelivery = await deliveries.get(organization.id, delivery.id);

    const invoice = await invoices.create(organization.id, {
      customerId: customer.id,
      deliveryId: delivery.id,
      invoiceDate: '2026-11-26',
      dueDate: '2026-12-26',
      lines: [{ deliveryLineId: postedDelivery.lines[0].id, quantity: '3', unitPrice: '150' }],
    }, actor);
    await invoices.post(organization.id, invoice.id, actor);
    const receipt = await customerReceipts.create(organization.id, {
      customerId: customer.id,
      receiptDate: '2026-11-28',
      amount: '450',
      cashAccountId: accountIds.get('CASH')!,
      allocations: [{ invoiceId: invoice.id, amount: '450' }],
    }, actor);
    await customerReceipts.post(organization.id, receipt.id, actor);

    // One open posted invoice gives visitors an outstanding receivable to settle
    // through the Integration Lab's simulated payment workflow.
    const openSo = await salesOrders.create(organization.id, {
      customerId: customer.id,
      warehouseId: rawWarehouse.id,
      orderDate: '2026-11-27',
      lines: [{ productId: desk.id, quantity: '2', unitId: unit.id, unitPrice: '150' }],
    }, actor);
    await salesOrders.submit(organization.id, openSo.id, actor);
    await salesOrders.approve(organization.id, openSo.id, actor);
    await salesOrders.confirm(organization.id, openSo.id, actor);
    const openSoDetail = await salesOrders.get(organization.id, openSo.id);
    const openDelivery = await deliveries.create(organization.id, {
      salesOrderId: openSo.id,
      warehouseId: rawWarehouse.id,
      deliveryDate: '2026-11-29',
      lines: [{ salesOrderLineId: openSoDetail.lines[0].id, quantity: '2' }],
    }, actor);
    await deliveries.post(organization.id, openDelivery.id, actor);
    const postedOpenDelivery = await deliveries.get(organization.id, openDelivery.id);
    const openInvoice = await invoices.create(organization.id, {
      customerId: customer.id,
      deliveryId: openDelivery.id,
      invoiceDate: '2026-11-30',
      dueDate: '2026-12-30',
      lines: [{ deliveryLineId: postedOpenDelivery.lines[0].id, quantity: '2', unitPrice: '150' }],
    }, actor);
    await invoices.post(organization.id, openInvoice.id, actor);

    const journal = await journals.create(organization.id, {
      postingDate: '2026-11-30',
      description: 'Demo opening equity',
      lines: [
        { accountId: accountIds.get('CASH')!, debit: '1000', credit: '0' },
        { accountId: accountIds.get('EQ')!, debit: '0', credit: '1000' },
      ],
    }, actor);
    await journals.post(organization.id, journal.id, actor);

    // New-module demo data (branches, cash/bank, FX, CRM, HRM, assets).
    await db
      .insert(cashBankAccounts)
      .values({ organizationId: organization.id, code: 'BANK-1', name: 'Operating Bank', accountType: 'Bank', openingBalance: '0' });
    await db.insert(exchangeRates).values({
      organizationId: organization.id,
      fromCurrency: 'USD',
      toCurrency: 'BDT',
      rate: '110',
      effectiveDate: new Date('2026-11-01'),
    });
    await db.insert(customerContacts).values({
      organizationId: organization.id,
      customerId: customer.id,
      name: 'Ayesha Rahman',
      role: 'Procurement Lead',
      email: 'ayesha@northstar.example',
    });
    await db.insert(customerActivities).values({
      organizationId: organization.id,
      customerId: customer.id,
      type: 'meeting',
      activityDate: new Date('2026-11-20'),
      summary: 'Reviewed the Q4 furniture order and delivery schedule.',
    });
    await db.insert(employees).values({
      organizationId: organization.id,
      code: 'EMP-1',
      name: 'Karim Hossain',
      department: 'Warehouse',
      title: 'Warehouse Supervisor',
      hireDate: new Date('2025-03-01'),
    });
    await db.insert(fixedAssets).values({
      organizationId: organization.id,
      code: 'FA-1',
      name: 'CNC Router',
      category: 'Machinery',
      cost: '120000',
      acquisitionDate: new Date('2025-01-01'),
      usefulLifeMonths: 120,
    });
  }
}
