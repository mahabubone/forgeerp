import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { StatutoryService } from '../../src/modules/stat/statutory.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const statutory = new StatutoryService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'stat@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const [reviewer] = await db
    .insert(users)
    .values({ email: 'reviewer@tenant.test', passwordHash: 'test', fullName: 'Tax Reviewer' })
    .returning();
  const org = await orgService.create(
    { name: 'Stat Org', businessIdentifier: 'STAT-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['stat.view', 'stat.manage', 'finance.view', 'finance.post', 'finance.manage']);
  await accountsService.createPeriod(org.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['EQ', 'Equity'], ['REV', 'Revenue'], ['TAX', 'Liability'], ['TDS', 'Liability'],
  ] as const) {
    const account = await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const reviewerActor = actorFor(reviewer.id, org.id, ['stat.view', 'stat.review']);
  return { org, actor, reviewerActor, accountMap };
}

describe('statutory draft summaries (integration)', () => {
  beforeEach(resetDatabase);

  it('generates a VAT draft from posted journal tax lines', async () => {
    const ctx = await seed();
    const journal = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      description: 'Tax collected',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '115', credit: '0' },
        { accountId: ctx.accountMap.REV, debit: '0', credit: '100' },
        { accountId: ctx.accountMap.TAX, debit: '0', credit: '15' },
      ],
    }, ctx.actor);
    await journals.post(ctx.org.id, journal.id, ctx.actor);

    const draft = await statutory.generateDraft(ctx.org.id, { type: 'vat', period: '2026-11' }, ctx.actor);
    expect(draft.status).toBe('DRAFT');
    expect(draft.summary.total).toBe('15.000000');
    expect(draft.summary.reviewer).toBe('Pending legal/tax review');
  });

  it('regenerates the same draft without a duplicate', async () => {
    const ctx = await seed();
    const first = await statutory.generateDraft(ctx.org.id, { type: 'tds', period: '2026-11' }, ctx.actor);
    const second = await statutory.generateDraft(ctx.org.id, { type: 'tds', period: '2026-11' }, ctx.actor);
    expect(second.id).toBe(first.id);
    expect(await statutory.list(ctx.org.id)).toHaveLength(1);
  });

  it('rejects an invalid period', async () => {
    const ctx = await seed();
    await expect(
      statutory.generateDraft(ctx.org.id, { type: 'vat', period: '2026-13' }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
describe('statutory review and evidence (integration)', () => {
  beforeEach(resetDatabase);

  it('requires a different reviewer and makes reviewed drafts immutable', async () => {
    const ctx = await seed();
    const journal = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      description: 'Tax collected',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '115', credit: '0' },
        { accountId: ctx.accountMap.REV, debit: '0', credit: '100' },
        { accountId: ctx.accountMap.TAX, debit: '0', credit: '15' },
      ],
    }, ctx.actor);
    await journals.post(ctx.org.id, journal.id, ctx.actor);
    const draft = await statutory.generateDraft(ctx.org.id, { type: 'vat', period: '2026-11' }, ctx.actor);

    await expect(statutory.review(ctx.org.id, draft.id, { decision: 'REVIEWED' }, ctx.actor))
      .rejects.toBeInstanceOf(BadRequestException);
    const reviewed = await statutory.review(ctx.org.id, draft.id, { decision: 'REVIEWED' }, ctx.reviewerActor);
    expect(reviewed.status).toBe('REVIEWED');
    expect(reviewed.summary.reviewer).toBe(ctx.reviewerActor.userId);
    await expect(statutory.generateDraft(ctx.org.id, { type: 'vat', period: '2026-11' }, ctx.actor))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns reconciled evidence and a labelled CSV working paper', async () => {
    const ctx = await seed();
    const journal = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      description: 'Tax collected',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '115', credit: '0' },
        { accountId: ctx.accountMap.REV, debit: '0', credit: '100' },
        { accountId: ctx.accountMap.TAX, debit: '0', credit: '15' },
      ],
    }, ctx.actor);
    await journals.post(ctx.org.id, journal.id, ctx.actor);
    const draft = await statutory.generateDraft(ctx.org.id, { type: 'vat', period: '2026-11' }, ctx.actor);

    const evidence = await statutory.evidence(ctx.org.id, draft.id);
    expect(evidence.reconciles).toBe(true);
    expect(evidence.lines).toHaveLength(1);
    const csv = await statutory.exportCsv(ctx.org.id, draft.id);
    expect(csv).toContain('NOT A STATUTORY RETURN');
    expect(csv).toContain(journal.id);
  });
});
