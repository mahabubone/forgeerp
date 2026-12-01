const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const PATTERN = /^-?\d+(\.\d{1,6})?$/;

function toScaled(value: string): bigint {
  if (!PATTERN.test(value)) throw new Error(`Invalid decimal: ${value}`);
  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [whole, fraction = ''] = unsigned.split('.');
  const scaled = BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
  return negative ? -scaled : scaled;
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? '-' : ''}${absolute / FACTOR}.${(absolute % FACTOR).toString().padStart(6, '0')}`;
}

function multiply(a: string, b: string): bigint {
  return (toScaled(a) * toScaled(b)) / FACTOR;
}

export function lineTotal(quantity: string, unitPrice: string): string {
  return fromScaled(multiply(quantity, unitPrice));
}

export function documentTotal(lines: string[]): string {
  return fromScaled(lines.reduce((sum, line) => sum + toScaled(line), 0n));
}

export function remainingQuantity(ordered: string, received: string): string {
  return fromScaled(toScaled(ordered) - toScaled(received));
}

export function calculateVariances(
  billedQuantity: string,
  billedUnitPrice: string,
  receivedQuantity: string,
  orderedUnitPrice: string,
) {
  const quantityVariance = fromScaled(toScaled(billedQuantity) - toScaled(receivedQuantity));
  const priceVariance = fromScaled(toScaled(billedUnitPrice) - toScaled(orderedUnitPrice));
  return {
    quantityVariance,
    priceVariance,
    hasVariance: quantityVariance !== '0.000000' || priceVariance !== '0.000000',
  };
}

export function canPostBill(hasVariance: boolean, acknowledgeVariance: boolean): boolean {
  return !hasVariance || acknowledgeVariance;
}

export function movementTypeForPurpose(purpose: string): 'production_issue' | 'sales_issue' {
  return purpose === 'customer' ? 'sales_issue' : 'production_issue';
}
