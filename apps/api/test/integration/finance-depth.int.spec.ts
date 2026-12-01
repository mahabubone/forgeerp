import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { cashBankAccounts, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { CashFlowService } from '../../src/modules/finance/cash-flow.service';
import { ReconciliationService } from '../../src/modules/finance/reconciliation.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const cashFlow = new CashFlowService(db);
const reconciliations = new ReconciliationService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'findepth@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const org = await orgService.create(
    { name: 'Finance Depth Org', businessIdentifier: 'FIN-DEPTH', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['finance.view', 'finance.post', 'finance.manage']);
  await accountsService.createPeriod(org.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'],
  ] as const) {
    const account = await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const [bank] = await db.insert(cashBankAccounts).values({ organizationId: org.id, code: 'BANK1', name: 'Operating', accountType: 'Bank' }).returning();
  return { org, actor, accountMap, bank };
}

async function postJournal(ctx: Awaited<ReturnType<typeof seed>>, lines: { accountId: string; debit: string; credit: string }[]) {
  const journal = await journals.create(ctx.org.id, {
    postingDate: '2026-11-15',
    description: 'Test',
    lines,
  }, ctx.actor);
  return journals.post(ctx.org.id, journal.id, ctx.actor);
}

describe('finance depth (integration)', () => {
  beforeEach(resetDatabase);

  it('derives a classified cash-flow statement from posted journals', async () => {
    const ctx = await seed();
    await postJournal(ctx, [
      { accountId: ctx.accountMap.CASH, debit: '1000', credit: '0' },
      { accountId: ctx.accountMap.REV, debit: '0', credit: '1000' },
    ]);
    await postJournal(ctx, [
      { accountId: ctx.accountMap.INV, debit: '500', credit: '0' },
      { accountId: ctx.accountMap.CASH, debit: '0', credit: '500' },
    ]);
    await postJournal(ctx, [
      { accountId: ctx.accountMap.CASH, debit: '2000', credit: '0' },
      { accountId: ctx.accountMap.EQ, debit: '0', credit: '2000' },
    ]);

    const statement = await cashFlow.compute(ctx.org.id, '2026-11-01', '2026-11-30');
    expect(statement.operating).toBe('1000.000000');
    expect(statement.investing).toBe('-500.000000');
    expect(statement.financing).toBe('2000.000000');
    expect(statement.net).toBe('2500.000000');
  });

  it('reconciles a cash/bank account to its statement balance', async () => {
    const ctx = await seed();
    const journal = await postJournal(ctx, [
      { accountId: ctx.accountMap.CASH, debit: '2500', credit: '0' },
      { accountId: ctx.accountMap.REV, debit: '0', credit: '2500' },
    ]);

    const created = await reconciliations.create(ctx.org.id, {
      cashBankAccountId: ctx.bank.id,
      openingBalance: '0',
      statementBalance: '2500',
    }, ctx.actor);
    expect(created.status).toBe('OPEN');

    const withLine = await reconciliations.addLine(ctx.org.id, created.id, {
      lineDate: '2026-11-15',
      description: 'Receipt',
      amount: '2500',
    }, ctx.actor);
    const lineId = withLine.lines[0].id;

    const matched = await reconciliations.match(ctx.org.id, created.id, lineId, { journalId: journal.id }, ctx.actor);
    expect(matched.difference).toBe('0.000000');
    expect(matched.status).toBe('RECONCILED');
  });

  it('keeps a reconciliation open when the difference is non-zero', async () => {
    const ctx = await seed();
    const created = await reconciliations.create(ctx.org.id, {
      cashBankAccountId: ctx.bank.id,
      openingBalance: '0',
      statementBalance: '1000',
    }, ctx.actor);
    const withLine = await reconciliations.addLine(ctx.org.id, created.id, {
      lineDate: '2026-11-15',
      description: 'Partial',
      amount: '400',
    }, ctx.actor);
    expect(withLine.difference).toBe('1000.000000');
    expect(withLine.status).toBe('OPEN');
  });
});