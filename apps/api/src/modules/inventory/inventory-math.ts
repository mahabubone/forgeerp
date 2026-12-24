const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const DECIMAL_PATTERN = /^\d+(\.\d{1,6})?$/;

export function isNonNegativeDecimal(value: string): boolean {
  return DECIMAL_PATTERN.test(value);
}

function toScaled(value: string): bigint {
  if (!isNonNegativeDecimal(value)) {
    throw new Error(`Invalid non-negative decimal: ${value}`);
  }
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, 6));
}

function fromScaled(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / FACTOR;
  const fraction = (absolute % FACTOR).toString().padStart(6, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

export function addQuantities(left: string, right: string): string {
  return fromScaled(toScaled(left) + toScaled(right));
}

export function subtractQuantities(left: string, right: string): string {
  return fromScaled(toScaled(left) - toScaled(right));
}

export function availableQuantity(onHand: string, reserved: string): string {
  return fromScaled(toScaled(onHand) - toScaled(reserved));
}

export function canReserve(onHand: string, reserved: string, quantity: string): boolean {
  if (!isNonNegativeDecimal(quantity) || toScaled(quantity) === 0n) return false;
  return toScaled(quantity) <= toScaled(availableQuantity(onHand, reserved));
}

export function weightedAverageCost(
  currentOnHand: string,
  currentAverageCost: string,
  incomingQuantity: string,
  incomingUnitCost: string,
): string {
  const onHand = toScaled(currentOnHand);
  const average = toScaled(currentAverageCost);
  const quantity = toScaled(incomingQuantity);
  const unitCost = toScaled(incomingUnitCost);
  const totalQuantity = onHand + quantity;
  if (totalQuantity === 0n) return fromScaled(0n);

  const totalCostScaled = (onHand * average + quantity * unitCost) / FACTOR;
  return fromScaled((totalCostScaled * FACTOR) / totalQuantity);
}

/** Decimal-safe non-negative division rounded to 6 decimal places. */
export function divideDecimal(numerator: string, denominator: string): string {
  const divisor = toScaled(denominator);
  if (divisor === 0n) throw new Error('Division by zero');
  const dividend = toScaled(numerator) * FACTOR;
  return fromScaled((dividend + divisor / 2n) / divisor);
}
