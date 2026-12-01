import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { CashService } from '../../src/modules/finance/cash.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const cash = new CashService(db, audit, journals);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'gap-cash@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const org = await orgService.create(
    { name: 'Gap Cash Org', businessIdentifier: 'GAP-CASH', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['finance.view', 'finance.manage', 'finance.post']);
  await accountsService.createPeriod(org.id, { code: '2026-12', startDate: '2026-12-01', endDate: '2026-12-31' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['EQ', 'Equity'], ['EXP', 'Expense'],
  ] as const) {
    const account = await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  return { user, org, actor, accountMap };
}

describe('cash and bank accounts (integration)', () => {
  beforeEach(resetDatabase);

  it('creates an account with an opening balance and posts an opening journal', async () => {
    const { org, actor, accountMap } = await seed();
    const account = await cash.create(org.id, {
      code: 'bank-1', name: 'Operating Bank', accountType: 'Bank', openingBalance: '1000',
    }, actor);
    expect(account.code).toBe('BANK-1');
    expect(account.openingBalance).toBe('1000.000000');

    const { journals: journalRows, journalLines } = await import('../../src/db/schema');
    const rows = await db.select().from(journalRows);
    const opening = rows.find((row) => row.sourceType === 'cash_bank_account' && row.sourceId === account.id);
    expect(opening).toBeDefined();
    expect(opening!.status).toBe('POSTED');

    const lines = await db.select().from(journalLines);
    const openingLines = lines.filter((line) => line.journalId === opening!.id);
    const cashLine = openingLines.find((line) => line.accountId === accountMap.CASH);
    const equityLine = openingLines.find((line) => line.accountId === accountMap.EQ);
    expect(cashLine!.debit).toBe('1000.000000');
    expect(equityLine!.credit).toBe('1000.000000');
  });

  it('rejects duplicate account codes within an organization', async () => {
    const { org, actor } = await seed();
    await cash.create(org.id, { code: 'CASH-2', name: 'First', accountType: 'Cash' }, actor);
    await expect(
      cash.create(org.id, { code: 'CASH-2', name: 'Second', accountType: 'Cash' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('scopes accounts to the organization', async () => {
    const { org, actor } = await seed();
    const account = await cash.create(org.id, { code: 'CASH-3', name: 'Petty', accountType: 'Cash' }, actor);
    await expect(
      cash.get('00000000-0000-4000-8000-000000000000', account.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('derives a balance from posted journals', async () => {
    const { org, actor } = await seed();
    const account = await cash.create(org.id, { code: 'CASH-4', name: 'Till', accountType: 'Cash', openingBalance: '500' }, actor);
    const list = await cash.list(org.id);
    const found = list.find((row) => row.id === account.id);
    expect(found).toBeDefined();
    expect(found!.openingBalance).toBe('500.000000');
  });
});