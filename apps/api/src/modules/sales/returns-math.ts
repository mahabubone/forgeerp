const SCALE = 6n;
const FACTOR = 10n ** SCALE;

function toScaled(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(6, '0')}`;
}

export function sumLineTotals(lineTotals: string[]): string {
  return fromScaled(lineTotals.reduce((acc, value) => acc + toScaled(value), 0n));
}

export function exceedsQuantity(quantity: string, cap: string): boolean {
  return toScaled(quantity) > toScaled(cap);
}