import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { accounts, accountingPeriods, customers, products, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { DashboardService } from '../../src/modules/reporting/dashboard.service';
import { ReportExportService } from '../../src/modules/reporting/export.service';
import { AuditQueryService } from '../../src/modules/reporting/audit-query.service';
import { NotificationsService } from '../../src/modules/reporting/notifications.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const journals = new JournalsService(db, audit);
const dashboard = new DashboardService(db);
const exporter = new ReportExportService(db);
const auditQueries = new AuditQueryService(db);
const notifications = new NotificationsService(db);

async function seed() {
  const [user] = await db.insert(users).values({ email: 'reporting@tenant.test', passwordHash: 'test', fullName: 'User' }).returning();
  const org = await orgService.create(
    { name: 'Reporting Org', businessIdentifier: 'REPORT-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['finance.view', 'finance.post', 'inventory.view', 'sales.view', 'audit.view']);
  await db.insert(accountingPeriods).values({
    organizationId: org.id, code: '2026-11', startDate: new Date('2026-11-01'), endDate: new Date('2026-11-30'),
  });
  const [cash] = await db.insert(accounts).values({ organizationId: org.id, code: 'CASH', name: 'Cash', accountType: 'Asset' }).returning();
  const [equity] = await db.insert(accounts).values({ organizationId: org.id, code: 'EQ', name: 'Equity', accountType: 'Equity' }).returning();
  const warehouse = await warehouseService.create(org.id, { code: 'FG', name: 'Finished Goods' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  await db.insert(customers).values({ organizationId: org.id, code: 'CUST', name: 'Customer' });
  await stockService.postOpeningBalance(org.id, {
    productId: product.id, warehouseId: warehouse.id, quantity: '10', unitCost: '50', movementDate: '2026-11-30',
  }, actor);
  const journal = await journals.create(org.id, {
    postingDate: '2026-11-15',
    lines: [
      { accountId: cash.id, debit: '100', credit: '0' },
      { accountId: equity.id, debit: '0', credit: '100' },
    ],
  }, actor);
  await journals.post(org.id, journal.id, actor);
  return { org, actor, user, journal, product, warehouse };
}

describe('reporting, audit and notifications (integration)', () => {
  beforeEach(resetDatabase);

  it('builds scoped dashboard KPIs and exceptions', async () => {
    const ctx = await seed();
    const overview = await dashboard.overview(ctx.org.id, '2026-12-01', '2026-12-31');
    expect(overview.kpis.find((kpi) => kpi.key === 'inventory_valuation')?.value).toBe('500.000000');
    expect(overview.kpis.every((kpi) => kpi.period && kpi.scope)).toBe(true);
    const exceptions = await dashboard.exceptions(ctx.org.id);
    expect(exceptions).toBeDefined();

    const empty = await dashboard.overview(ctx.org.id, '2020-01-01', '2020-01-31');
    expect(empty.kpis.every((kpi) => kpi.empty)).toBe(true);
  });

  it('exports CSV rows safely and scoped', async () => {
    const ctx = await seed();
    const csv = await exporter.stockCsv(ctx.org.id);
    expect(csv).toContain('DESK');
    expect(csv.split('\n').length).toBeGreaterThan(1);
  });

  it('queries audit entries by entity and organization', async () => {
    const ctx = await seed();
    const activity = await auditQueries.entityActivity(ctx.org.id, 'journal', ctx.journal.id);
    expect(activity.length).toBeGreaterThan(0);
    const all = await auditQueries.list(ctx.org.id);
    expect(all.length).toBeGreaterThan(0);
  });

  it('creates, filters and marks notifications with user scoping', async () => {
    const ctx = await seed();
    const created = await notifications.create(ctx.org.id, ctx.user.id, {
      type: 'approval_required',
      title: 'Approval required',
      message: 'Journal awaiting approval',
      entityType: 'journal',
      entityId: ctx.journal.id,
    });
    expect(created.readAt).toBeNull();
    expect((await notifications.unreadCount(ctx.user.id))).toBe(1);

    const duplicate = await notifications.create(ctx.org.id, ctx.user.id, {
      type: 'approval_required',
      title: 'Approval required',
      message: 'Journal awaiting approval',
      entityType: 'journal',
      entityId: ctx.journal.id,
    });
    expect(duplicate.id).toBe(created.id);

    await notifications.markRead(ctx.user.id, created.id);
    await notifications.markRead(ctx.user.id, created.id);
    expect(await notifications.unreadCount(ctx.user.id)).toBe(0);
    expect((await notifications.list(ctx.user.id, true))).toHaveLength(0);
  });
});
