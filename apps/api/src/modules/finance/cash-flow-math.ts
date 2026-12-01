const SCALE = 6n;
const FACTOR = 10n ** SCALE;

function toScaled(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / FACTOR}.${(absolute % FACTOR).toString().padStart(6, '0')}`;
}

export type CashFlowClass = 'operating' | 'investing' | 'financing';

export function classifyAccountType(accountType: string): CashFlowClass {
  if (accountType === 'Revenue' || accountType === 'Expense') return 'operating';
  if (accountType === 'Asset') return 'investing';
  return 'financing';
}

export function reconciliationDifference(
  statementBalance: string,
  openingBalance: string,
  matchedAmounts: string[],
): string {
  const cleared = matchedAmounts.reduce((acc, value) => acc + toScaled(value), toScaled(openingBalance));
  return fromScaled(toScaled(statementBalance) - cleared);
}