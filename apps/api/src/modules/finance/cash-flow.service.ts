import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accounts, cashBankAccounts, journalLines, journals } from '../../db/schema';
import { classifyAccountType, type CashFlowClass } from './cash-flow-math';

const SCALE = 6n;
const FACTOR = 10n ** SCALE;

function toScaled(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(6, '0')}`;
}

@Injectable()
export class CashFlowService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async compute(organizationId: string, fromDate: string, toDate: string) {
    const cashAccounts = await this.db
      .select({ id: cashBankAccounts.id })
      .from(cashBankAccounts)
      .where(eq(cashBankAccounts.organizationId, organizationId));
    const cashAccountIds = new Set(cashAccounts.map((row) => row.id));

    const accountRows = await this.db
      .select({ id: accounts.id, code: accounts.code, accountType: accounts.accountType })
      .from(accounts)
      .where(eq(accounts.organizationId, organizationId));
    const accountMap = new Map(accountRows.map((row) => [row.id, row]));
    for (const row of accountRows) {
      if (row.code.toUpperCase() === 'CASH') cashAccountIds.add(row.id);
    }

    const posted = await this.db
      .select({ id: journals.id })
      .from(journals)
      .where(
        and(
          eq(journals.organizationId, organizationId),
          eq(journals.status, 'POSTED'),
          gte(journals.postingDate, new Date(fromDate)),
          lte(journals.postingDate, new Date(toDate)),
        ),
      );
    const journalIds = new Set(posted.map((row) => row.id));
    if (journalIds.size === 0) {
      return { operating: '0.000000', investing: '0.000000', financing: '0.000000', net: '0.000000' };
    }

    const lines = await this.db
      .select({
        journalId: journalLines.journalId,
        accountId: journalLines.accountId,
        debit: journalLines.debit,
        credit: journalLines.credit,
      })
      .from(journalLines);

    const totals: Record<CashFlowClass, bigint> = { operating: 0n, investing: 0n, financing: 0n };
    const byJournal = new Map<string, typeof lines>();
    for (const line of lines) {
      if (!journalIds.has(line.journalId)) continue;
      const group = byJournal.get(line.journalId) ?? [];
      group.push(line);
      byJournal.set(line.journalId, group);
    }

    for (const group of byJournal.values()) {
      const nonCash = group.find((line) => !cashAccountIds.has(line.accountId));
      const classification = classifyAccountType(
        nonCash ? accountMap.get(nonCash.accountId)?.accountType ?? 'Asset' : 'Asset',
      );
      for (const line of group) {
        if (!cashAccountIds.has(line.accountId)) continue;
        const effect = toScaled(line.debit) - toScaled(line.credit);
        totals[classification] += effect;
      }
    }

    const net = totals.operating + totals.investing + totals.financing;
    return {
      operating: fromScaled(totals.operating),
      investing: fromScaled(totals.investing),
      financing: fromScaled(totals.financing),
      net: fromScaled(net),
    };
  }
}