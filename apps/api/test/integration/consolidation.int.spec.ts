import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { FinanceReportsService } from '../../src/modules/finance/reports.service';
import { ConsolidationService } from '../../src/modules/tre/consolidation.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const reports = new FinanceReportsService(db);
const consolidation = new ConsolidationService(db, audit, reports);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'consol@tenant.test', passwordHash: 'test', fullName: 'Group Accountant' })
    .returning();
  const actor = actorFor(user.id, null, ['consol.view', 'consol.manage', 'finance.view', 'finance.post', 'finance.manage']);
  const parent = await orgService.create(
    { name: 'Parent Org', businessIdentifier: 'PARENT-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actor,
  );
  const childA = await orgService.create(
    { name: 'Child A', businessIdentifier: 'CHILD-A', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actor,
  );
  const childB = await orgService.create(
    { name: 'Child B', businessIdentifier: 'CHILD-B', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actor,
  );
  return { user, parent, childA, childB, actor };
}

async function postIn(ctx: Awaited<ReturnType<typeof seed>>, orgId: string, amount: string) {
  const actor = actorFor(ctx.user.id, orgId, ['finance.view', 'finance.post', 'finance.manage']);
  await accountsService.createPeriod(orgId, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [['CASH', 'Asset'], ['REV', 'Revenue']] as const) {
    const account = await accountsService.create(orgId, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const journal = await journals.create(orgId, {
    postingDate: '2026-11-15',
    description: 'Test',
    lines: [
      { accountId: accountMap.CASH, debit: amount, credit: '0' },
      { accountId: accountMap.REV, debit: '0', credit: amount },
    ],
  }, actor);
  await journals.post(orgId, journal.id, actor);
}

describe('multi-entity consolidation (integration)', () => {
  beforeEach(resetDatabase);

  it('aggregates child trial balances into the group currency', async () => {
    const ctx = await seed();
    await postIn(ctx, ctx.childA.id, '100');
    await postIn(ctx, ctx.childB.id, '50');

    const group = await consolidation.createGroup(ctx.parent.id, { name: 'Group', groupCurrency: 'BDT' }, ctx.actor);
    await consolidation.addMember(ctx.parent.id, group.id, { organizationId: ctx.childA.id }, ctx.actor);
    await consolidation.addMember(ctx.parent.id, group.id, { organizationId: ctx.childB.id }, ctx.actor);

    const result = await consolidation.consolidate(ctx.parent.id, group.id, '2026-11-01', '2026-11-30');
    expect(result.groupCurrency).toBe('BDT');
    const cash = result.rows.find((row) => row.code === 'CASH');
    const revenue = result.rows.find((row) => row.code === 'REV');
    expect(cash!.debit).toBe('150.000000');
    expect(revenue!.credit).toBe('150.000000');
    expect(result.totals.debit).toBe('150.000000');
  });
});