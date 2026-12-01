const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const PATTERN = /^-?\d+(\.\d{1,6})?$/;

function toScaled(value: string): bigint {
  if (!PATTERN.test(value)) throw new Error(`Invalid decimal: ${value}`);
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(6, '0')}`;
}

export function isZeroDecimal(value: string): boolean {
  return toScaled(value) === 0n;
}

export function journalIsBalanced(
  lines: Array<{ debit: string; credit: string }>,
): boolean {
  let debits = 0n;
  let credits = 0n;
  for (const line of lines) {
    debits += toScaled(line.debit);
    credits += toScaled(line.credit);
  }
  return debits === credits;
}

export function reversalLines<T extends { debit: string; credit: string }>(lines: T[]): T[] {
  return lines.map((line) => ({
    ...line,
    debit: line.credit,
    credit: line.debit,
  }));
}

export function allocatePayment(
  amount: string,
  outstanding: Array<{ id: string; outstanding: string }>,
): { allocations: Array<{ id: string; amount: string }>; unallocated: string } {
  let remaining = toScaled(amount);
  const allocations: Array<{ id: string; amount: string }> = [];
  for (const item of outstanding) {
    if (remaining === 0n) break;
    const available = toScaled(item.outstanding);
    const applied = available < remaining ? available : remaining;
    if (applied > 0n) {
      allocations.push({ id: item.id, amount: fromScaled(applied) });
      remaining -= applied;
    }
  }
  return { allocations, unallocated: fromScaled(remaining) };
}

export function agingBucket(daysOverdue: number): string {
  if (daysOverdue <= 0) return 'current';
  if (daysOverdue <= 30) return '1-30';
  if (daysOverdue <= 60) return '31-60';
  if (daysOverdue <= 90) return '61-90';
  return '90+';
}

export function trialBalanceTotals(lines: Array<{ debit: string; credit: string }>) {
  let debits = 0n;
  let credits = 0n;
  for (const line of lines) {
    debits += toScaled(line.debit);
    credits += toScaled(line.credit);
  }
  return {
    debits: fromScaled(debits),
    credits: fromScaled(credits),
    balanced: debits === credits,
  };
}

export function pnlTotals(values: { revenue: string; expense: string }) {
  const revenue = toScaled(values.revenue);
  const expense = toScaled(values.expense);
  return {
    revenue: fromScaled(revenue),
    expense: fromScaled(expense),
    net: fromScaled(revenue - expense),
  };
}

export function balanceSheetTotals(values: {
  assets: string;
  liabilities: string;
  equity: string;
}) {
  const assets = toScaled(values.assets);
  const liabilitiesPlusEquity = toScaled(values.liabilities) + toScaled(values.equity);
  return {
    assets: fromScaled(assets),
    liabilitiesPlusEquity: fromScaled(liabilitiesPlusEquity),
    balanced: assets === liabilitiesPlusEquity,
  };
}

export function inventoryValue(quantity: string, unitCost: string): string {
  return fromScaled((toScaled(quantity) * toScaled(unitCost)) / FACTOR);
}
