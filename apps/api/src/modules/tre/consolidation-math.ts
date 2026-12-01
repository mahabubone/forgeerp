import { addQuantities } from '../inventory/inventory-math';

export interface ConsolidationAccount {
  code: string;
  name: string;
  accountType: string;
  debit: string;
  credit: string;
}

export function combineAccounts(rows: ConsolidationAccount[]): ConsolidationAccount[] {
  const byCode = new Map<string, ConsolidationAccount>();
  for (const row of rows) {
    const existing = byCode.get(row.code);
    if (existing) {
      existing.debit = addQuantities(existing.debit, row.debit);
      existing.credit = addQuantities(existing.credit, row.credit);
    } else {
      byCode.set(row.code, {
        ...row,
        debit: addQuantities(row.debit, '0'),
        credit: addQuantities(row.credit, '0'),
      });
    }
  }
  return [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));
}