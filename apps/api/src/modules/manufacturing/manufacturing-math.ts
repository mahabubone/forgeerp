const SCALE = 6n;
const FACTOR = 10n ** SCALE;
const PATTERN = /^\d+(\.\d{1,6})?$/;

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

export function requiredComponentQuantity(
  bomQuantity: string,
  workOrderQuantity: string,
  scrapPercent = '0',
): string {
  const base = (toScaled(bomQuantity) * toScaled(workOrderQuantity)) / FACTOR;
  const multiplier = 100n * FACTOR + toScaled(scrapPercent);
  return fromScaled((base * multiplier) / (100n * FACTOR));
}

export function remainingOutput(planned: string, completed: string): string {
  return fromScaled(toScaled(planned) - toScaled(completed));
}

export function canRecordOutput(
  planned: string,
  completed: string,
  additional: string,
): boolean {
  if (toScaled(additional) === 0n) return false;
  return toScaled(completed) + toScaled(additional) <= toScaled(planned);
}

export function canConsume(issued: string, consumed: string, additional: string): boolean {
  if (toScaled(additional) === 0n) return false;
  return toScaled(consumed) + toScaled(additional) <= toScaled(issued);
}

export function totalMaterialCost(
  items: Array<{ quantity: string; unitCost: string }>,
): string {
  let total = 0n;
  for (const item of items) {
    total += (toScaled(item.quantity) * toScaled(item.unitCost)) / FACTOR;
  }
  return fromScaled(total);
}
