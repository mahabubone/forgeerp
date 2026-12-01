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

export function canDeliver(ordered: string, delivered: string, additional: string): boolean {
  if (toScaled(additional) === 0n) return false;
  return toScaled(delivered) + toScaled(additional) <= toScaled(ordered);
}

const QUOTATION_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CONVERTED: 'Converted',
  CANCELLED: 'Cancelled',
};

const ORDER_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CONFIRMED: 'Confirmed',
  PARTIALLY_FULFILLED: 'Partially Fulfilled',
  FULFILLED: 'Fulfilled',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

export function quotationStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return QUOTATION_LABELS[status.toUpperCase()] ?? status;
}

export function salesOrderStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return ORDER_LABELS[status.toUpperCase()] ?? status;
}