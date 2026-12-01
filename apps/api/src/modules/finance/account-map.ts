import { eq } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { accounts, financeSettings } from '../../db/schema';

export type FinanceTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface FinanceAccountMap {
  ar?: string;
  revenue?: string;
  tax?: string;
  cash?: string;
  ap?: string;
  expense?: string;
  inventory?: string;
  equity?: string;
}

export async function financeAccountMap(
  tx: FinanceTransaction,
  organizationId: string,
): Promise<FinanceAccountMap> {
  const [settings] = await tx
    .select()
    .from(financeSettings)
    .where(eq(financeSettings.organizationId, organizationId))
    .limit(1);
  if (settings) {
    return {
      ar: settings.arAccountId ?? undefined,
      revenue: settings.revenueAccountId ?? undefined,
      tax: settings.taxAccountId ?? undefined,
      cash: settings.cashAccountId ?? undefined,
      ap: settings.apAccountId ?? undefined,
      expense: settings.expenseAccountId ?? undefined,
      inventory: settings.inventoryAccountId ?? undefined,
      equity: undefined,
    };
  }

  const rows = await tx.select().from(accounts).where(eq(accounts.organizationId, organizationId));
  const byCode = new Map(rows.map((row) => [row.code.toUpperCase(), row.id]));
  return {
    ar: byCode.get('AR'),
    revenue: byCode.get('REV'),
    tax: byCode.get('TAX'),
    cash: byCode.get('CASH'),
    ap: byCode.get('AP'),
    expense: byCode.get('EXP'),
    inventory: byCode.get('INV'),
    equity: byCode.get('EQ'),
  };
}
