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

export function transferMovements(quantity: string): Array<{ direction: 'out' | 'in'; quantity: string }> {
  const normalized = fromScaled(toScaled(quantity));
  return [
    { direction: 'out', quantity: normalized },
    { direction: 'in', quantity: normalized },
  ];
}

export function countVariance(systemQuantity: string, countedQuantity: string): string {
  return fromScaled(toScaled(countedQuantity) - toScaled(systemQuantity));
}

export function documentNumber(prefix: string, year: number, sequence: number): string {
  return `${prefix}-${year}-${String(sequence).padStart(6, '0')}`;
}