const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const PATTERN = /^-?\d+(\.\d{1,6})?$/;

function toScaled(value: string): bigint {
  if (!PATTERN.test(value)) throw new Error(`Invalid decimal: ${value}`);
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / FACTOR}.${(absolute % FACTOR).toString().padStart(6, '0')}`;
}

export function journalTotals(lines: Array<{ debit: string; credit: string }>) {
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

export function financeLineTotal(quantity: string, unitPrice: string): string {
  return fromScaled((toScaled(quantity) * toScaled(unitPrice)) / FACTOR);
}

export function balanceStatus(balanced: boolean): string {
  return balanced ? 'Balanced' : 'Not balanced';
}

const REPORT_TITLES: Record<string, string> = {
  'general-ledger': 'General Ledger',
  'trial-balance': 'Trial Balance',
  'profit-and-loss': 'Profit and Loss',
  'balance-sheet': 'Balance Sheet',
  'inventory-valuation': 'Inventory Valuation',
  'receivables-aging': 'Receivables Aging',
};

export function reportTitle(key: string): string {
  return REPORT_TITLES[key] ?? key;
}