import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accounts, journalLines, journals, products, stockBalances, stockMovements } from '../../db/schema';
import { addQuantities, subtractQuantities, weightedAverageCost } from '../inventory/inventory-math';
import {
  balanceSheetTotals,
  inventoryValue,
  pnlTotals,
  trialBalanceTotals,
} from './finance-math';

export interface ReportFilters {
  fromDate?: string;
  toDate?: string;
  accountId?: string;
}

@Injectable()
export class FinanceReportsService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async ledger(organizationId: string, filters: ReportFilters = {}) {
    const conditions = [
      eq(journals.organizationId, organizationId),
      eq(journals.status, 'POSTED'),
    ];
    if (filters.fromDate) conditions.push(gte(journals.postingDate, new Date(filters.fromDate)));
    if (filters.toDate) conditions.push(lte(journals.postingDate, new Date(filters.toDate)));
    if (filters.accountId) conditions.push(eq(journalLines.accountId, filters.accountId));

    const rows = await this.db
      .select({
        journalId: journals.id,
        journalNumber: journals.number,
        postingDate: journals.postingDate,
        accountId: journalLines.accountId,
        debit: journalLines.debit,
        credit: journalLines.credit,
        memo: journalLines.memo,
      })
      .from(journalLines)
      .innerJoin(journals, eq(journalLines.journalId, journals.id))
      .where(and(...conditions));
    return rows;
  }

  async trialBalance(organizationId: string, filters: ReportFilters = {}) {
    const lines = await this.ledger(organizationId, filters);
    const byAccount = new Map<string, { debit: string; credit: string }>();
    for (const line of lines) {
      const entry = byAccount.get(line.accountId) ?? { debit: '0', credit: '0' };
      entry.debit = addQuantities(entry.debit, line.debit);
      entry.credit = addQuantities(entry.credit, line.credit);
      byAccount.set(line.accountId, entry);
    }
    const totals = trialBalanceTotals(lines);
    return {
      rows: [...byAccount].map(([accountId, entry]) => ({ accountId, ...entry })),
      ...totals,
    };
  }

  async profitAndLoss(organizationId: string, filters: ReportFilters = {}) {
    const lines = await this.ledger(organizationId, filters);
    const accountRows = await this.db.select().from(accounts).where(eq(accounts.organizationId, organizationId));
    const typeById = new Map(accountRows.map((account) => [account.id, account.accountType]));
    let revenueDebit = '0';
    let revenueCredit = '0';
    let expenseDebit = '0';
    let expenseCredit = '0';
    for (const line of lines) {
      const type = typeById.get(line.accountId);
      if (type === 'Revenue') {
        revenueDebit = addQuantities(revenueDebit, line.debit);
        revenueCredit = addQuantities(revenueCredit, line.credit);
      }
      if (type === 'Expense') {
        expenseDebit = addQuantities(expenseDebit, line.debit);
        expenseCredit = addQuantities(expenseCredit, line.credit);
      }
    }
    const revenue = subtractQuantities(revenueCredit, revenueDebit);
    const expense = subtractQuantities(expenseDebit, expenseCredit);
    return { ...pnlTotals({ revenue, expense }) };
  }

  async balanceSheet(organizationId: string, asOf?: string) {
    const lines = await this.ledger(organizationId, { toDate: asOf });
    const accountRows = await this.db.select().from(accounts).where(eq(accounts.organizationId, organizationId));
    const typeById = new Map(accountRows.map((account) => [account.id, account.accountType]));
    const totals: Record<string, { debit: string; credit: string }> = {};
    const add = (type: string, debit: string, credit: string) => {
      const entry = totals[type] ?? { debit: '0', credit: '0' };
      entry.debit = addQuantities(entry.debit, debit);
      entry.credit = addQuantities(entry.credit, credit);
      totals[type] = entry;
    };
    for (const line of lines) {
      const type = typeById.get(line.accountId);
      if (type) add(type, line.debit, line.credit);
    }
    const value = (type: string, normalDebit: boolean) =>
      normalDebit
        ? subtractQuantities(totals[type]?.debit ?? '0', totals[type]?.credit ?? '0')
        : subtractQuantities(totals[type]?.credit ?? '0', totals[type]?.debit ?? '0');

    const assets = value('Asset', true);
    const liabilities = value('Liability', false);
    const equity = value('Equity', false);
    const revenue = value('Revenue', false);
    const expense = value('Expense', true);
    const currentResult = subtractQuantities(revenue, expense);
    const equityWithResult = addQuantities(equity, currentResult);
    return {
      ...balanceSheetTotals({ assets, liabilities, equity: equityWithResult }),
      asOf: asOf ? new Date(asOf).toISOString() : new Date().toISOString(),
      liabilities,
      equity: equityWithResult,
      currentResult,
    };
  }

  async inventoryValuation(organizationId: string, asOf?: string) {
    if (!asOf) {
      const rows = await this.db
        .select({
          productId: stockBalances.productId,
          warehouseId: stockBalances.warehouseId,
          onHand: stockBalances.onHand,
          averageCost: stockBalances.averageCost,
          sku: products.sku,
          name: products.name,
        })
        .from(stockBalances)
        .innerJoin(products, eq(stockBalances.productId, products.id))
        .where(eq(stockBalances.organizationId, organizationId));
      const lines = rows.map((row) => ({
        ...row,
        value: inventoryValue(row.onHand, row.averageCost),
      }));
      const total = lines.reduce((sum, line) => addQuantities(sum, line.value), '0');
      return { asOf: new Date().toISOString(), basis: 'current' as const, lines, total };
    }

    const cutoff = new Date(asOf.length === 10 ? `${asOf}T23:59:59.999Z` : asOf);
    const movements = await this.db
      .select({
        productId: stockMovements.productId,
        warehouseId: stockMovements.warehouseId,
        direction: stockMovements.direction,
        quantity: stockMovements.quantity,
        unitCost: stockMovements.unitCost,
        movementDate: stockMovements.movementDate,
        createdAt: stockMovements.createdAt,
        sku: products.sku,
        name: products.name,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .where(and(eq(stockMovements.organizationId, organizationId), lte(stockMovements.movementDate, cutoff)))
      .orderBy(stockMovements.movementDate, stockMovements.createdAt);

    const balances = new Map<
      string,
      { productId: string; warehouseId: string; sku: string; name: string; onHand: string; averageCost: string }
    >();
    for (const movement of movements) {
      const key = `${movement.productId}:${movement.warehouseId}`;
      const current = balances.get(key) ?? {
        productId: movement.productId,
        warehouseId: movement.warehouseId,
        sku: movement.sku,
        name: movement.name,
        onHand: '0',
        averageCost: '0',
      };
      if (movement.direction === 'in') {
        current.averageCost = weightedAverageCost(
          current.onHand,
          current.averageCost,
          movement.quantity,
          movement.unitCost ?? '0',
        );
        current.onHand = addQuantities(current.onHand, movement.quantity);
      } else {
        current.onHand = subtractQuantities(current.onHand, movement.quantity);
      }
      balances.set(key, current);
    }
    const lines = [...balances.values()].map((row) => ({
      ...row,
      value: inventoryValue(row.onHand, row.averageCost),
    }));
    const total = lines.reduce((sum, line) => addQuantities(sum, line.value), '0');
    return { asOf: cutoff.toISOString(), basis: 'historical' as const, lines, total };
  }
}
