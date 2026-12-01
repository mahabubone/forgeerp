const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const PATTERN = /^\d+(\.\d{1,6})?$/;

function toScaled(value: string): bigint {
  if (!PATTERN.test(value)) throw new Error(`Invalid decimal: ${value}`);
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(6, '0')}`;
}

export function salesLineTotal(quantity: string, unitPrice: string): string {
  return fromScaled((toScaled(quantity) * toScaled(unitPrice)) / FACTOR);
}

export function deliveredRemaining(ordered: string, delivered: string): string {
  return fromScaled(toScaled(ordered) - toScaled(delivered));
}

export function canDeliver(
  ordered: string,
  delivered: string,
  additional: string,
): boolean {
  if (toScaled(additional) === 0n) return false;
  return toScaled(delivered) + toScaled(additional) <= toScaled(ordered);
}

export function canReserveAll(
  available: readonly string[],
  quantities: readonly string[],
): boolean {
  if (available.length !== quantities.length) return false;
  return quantities.every((quantity, index) => {
    const scaled = toScaled(quantity);
    return scaled > 0n && scaled <= toScaled(available[index]);
  });
}