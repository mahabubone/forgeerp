const SCALE = 6n;
const FACTOR = 10n ** SCALE;

function toScaled(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(6, '0')}`;
}

export function monthlyDepreciation(cost: string, usefulLifeMonths: number): string {
  if (usefulLifeMonths <= 0) return '0.000000';
  return fromScaled(toScaled(cost) / BigInt(usefulLifeMonths));
}

export function cappedDepreciation(
  cost: string,
  accumulated: string,
  monthly: string,
): string {
  const remaining = toScaled(cost) - toScaled(accumulated);
  const charge = toScaled(monthly);
  return fromScaled(charge > remaining ? remaining : charge);
}