import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customers, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { ReceivablesService } from '../../src/modules/finance/receivables.service';
import { SalesOrdersService } from '../../src/modules/sales/sales-orders.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { CrmService } from '../../src/modules/crm/crm.service';
import { HrmService } from '../../src/modules/hrm/hrm.service';
import { AssetsService } from '../../src/modules/assets/assets.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const receivables = new ReceivablesService(db);
const stock = new StockService(db, audit);
const orders = new SalesOrdersService(db, audit, stock);
const crm = new CrmService(db, audit, receivables, orders);
const hrm = new HrmService(db, audit);
const assets = new AssetsService(db, audit, journals);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'r4@tenant.test', passwordHash: 'test', fullName: 'Manager' })
    .returning();
  const org = await orgService.create(
    { name: 'R4 Org', businessIdentifier: 'R4-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'crm.view', 'crm.manage', 'hrm.view', 'hrm.manage', 'assets.view', 'assets.manage',
    'finance.view', 'finance.post', 'finance.manage', 'sales.view',
  ]);
  await accountsService.createPeriod(org.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  await accountsService.createPeriod(org.id, { code: '2026-12', startDate: '2026-12-01', endDate: '2026-12-31' }, actor);
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'], ['TAX', 'Liability'], ['AD', 'Asset'],
  ] as const) {
    await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
  }
  const [customer] = await db.insert(customers).values({ organizationId: org.id, code: 'CUST', name: 'Customer' }).returning();
  return { org, actor, customer };
}

describe('CRM (integration)', () => {
  beforeEach(resetDatabase);

  it('records contacts and activities and builds a 360 view', async () => {
    const ctx = await seed();
    await crm.createContact(ctx.org.id, { customerId: ctx.customer.id, name: 'Jane', role: 'Buyer', email: 'jane@example.test' }, ctx.actor);
    await crm.createActivity(ctx.org.id, { customerId: ctx.customer.id, type: 'call', activityDate: '2026-11-10', summary: 'Discussed order' }, ctx.actor);

    const view = await crm.customer360(ctx.org.id, ctx.customer.id);
    expect(view.contacts).toHaveLength(1);
    expect(view.activities).toHaveLength(1);
    expect(view.financials.customerId).toBe(ctx.customer.id);
    expect(view.customer.id).toBe(ctx.customer.id);
  });

  it('rejects a contact for a customer outside the organization', async () => {
    const ctx = await seed();
    await expect(
      crm.createContact(ctx.org.id, { customerId: '00000000-0000-4000-8000-000000000000', name: 'X' }, ctx.actor),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('HRM (integration)', () => {
  beforeEach(resetDatabase);

  it('creates employees with unique codes and updates status', async () => {
    const ctx = await seed();
    const created = await hrm.create(ctx.org.id, { code: 'e1', name: 'Alice', department: 'Ops' }, ctx.actor);
    expect(created.code).toBe('E1');

    await expect(
      hrm.create(ctx.org.id, { code: 'E1', name: 'Dup' }, ctx.actor),
    ).rejects.toBeInstanceOf(ConflictException);

    const updated = await hrm.update(ctx.org.id, created.id, { status: 'inactive' }, ctx.actor);
    expect(updated.status).toBe('inactive');
  });
});

describe('Fixed assets (integration)', () => {
  beforeEach(resetDatabase);

  it('posts capped straight-line depreciation', async () => {
    const ctx = await seed();
    const asset = await assets.create(ctx.org.id, {
      code: 'a1', name: 'Machine', cost: '1200', acquisitionDate: '2026-11-01', usefulLifeMonths: 12,
    }, ctx.actor);

    const first = await assets.postDepreciation(ctx.org.id, asset.id, ctx.actor);
    expect(first.charge).toBe('100.000000');

    await expect(
      assets.postDepreciation(ctx.org.id, asset.id, ctx.actor),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a duplicate asset code', async () => {
    const ctx = await seed();
    await assets.create(ctx.org.id, { code: 'A1', name: 'X', cost: '100', acquisitionDate: '2026-11-01', usefulLifeMonths: 12 }, ctx.actor);
    await expect(
      assets.create(ctx.org.id, { code: 'A1', name: 'Y', cost: '100', acquisitionDate: '2026-11-01', usefulLifeMonths: 12 }, ctx.actor),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});