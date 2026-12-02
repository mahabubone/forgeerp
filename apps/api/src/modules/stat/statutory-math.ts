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

export interface TaxLine {
  debit: string;
  credit: string;
}

export function netTaxAmount(lines: TaxLine[]): string {
  return fromScaled(
    lines.reduce((acc, line) => acc + toScaled(line.credit) - toScaled(line.debit), 0n),
  );
}