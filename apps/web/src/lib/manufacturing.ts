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

export function requirementQuantity(
  bomQuantity: string,
  workOrderQuantity: string,
  scrapPercent = '0',
): string {
  const base = (toScaled(bomQuantity) * toScaled(workOrderQuantity)) / FACTOR;
  const multiplier = 100n * FACTOR + toScaled(scrapPercent);
  return fromScaled((base * multiplier) / (100n * FACTOR));
}

export function outputRemaining(planned: string, completed: string): string {
  return fromScaled(toScaled(planned) - toScaled(completed));
}

export function canReleaseWorkOrder(status: string | null | undefined): boolean {
  return status?.toUpperCase() === 'DRAFT';
}

const BOM_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  CANCELLED: 'Cancelled',
};

const WORK_ORDER_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  RELEASED: 'Released',
  IN_PROGRESS: 'In Progress',
  PARTIALLY_COMPLETED: 'Partially Completed',
  COMPLETED: 'Completed',
  CLOSED: 'Closed',
  ON_HOLD: 'On Hold',
  CANCELLED: 'Cancelled',
};

export function bomStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return BOM_LABELS[status.toUpperCase()] ?? status;
}

export function workOrderStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return WORK_ORDER_LABELS[status.toUpperCase()] ?? status;
}