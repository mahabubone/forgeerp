import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { cashBankAccounts, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { ReconciliationService } from '../../src/modules/finance/reconciliation.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const reconciliations = new ReconciliationService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'stmt@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const org = await orgService.create(
    { name: 'Stmt Org', businessIdentifier: 'STMT-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['finance.view', 'finance.manage']);
  const [bank] = await db
    .insert(cashBankAccounts)
    .values({ organizationId: org.id, code: 'BANK1', name: 'Operating', accountType: 'Bank' })
    .returning();
  return { org, actor, bank };
}

describe('manual statement import (integration)', () => {
  beforeEach(resetDatabase);

  it('imports valid rows, reports invalid rows, and skips duplicates', async () => {
    const ctx = await seed();
    const created = await reconciliations.create(ctx.org.id, {
      cashBankAccountId: ctx.bank.id,
      openingBalance: '0',
      statementBalance: '1000',
    }, ctx.actor);

    const text = ['date,description,amount', '2026-11-01,Receipt,600', '2026-11-02,Payment,400', 'bad-date,Nope,10'].join('\n');
    const first = await reconciliations.importLines(ctx.org.id, created.id, { text }, ctx.actor);
    expect(first.imported).toBe(2);
    expect(first.errors).toHaveLength(1);
    expect(first.reconciliation.lines).toHaveLength(2);

    const second = await reconciliations.importLines(ctx.org.id, created.id, { text }, ctx.actor);
    expect(second.imported).toBe(0);
    expect(second.skipped).toBe(2);
  });

  it('scopes imports to the organization', async () => {
    const ctx = await seed();
    const created = await reconciliations.create(ctx.org.id, {
      cashBankAccountId: ctx.bank.id,
      statementBalance: '100',
    }, ctx.actor);
    await expect(
      reconciliations.importLines('00000000-0000-4000-8000-000000000000', created.id, { text: '2026-11-01,X,1' }, ctx.actor),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});