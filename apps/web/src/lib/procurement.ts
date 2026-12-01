const SCALE = 6;
const FACTOR = 10n ** BigInt(SCALE);

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CONVERTED: 'Converted',
  SENT: 'Sent',
  PARTIALLY_RECEIVED: 'Partially Received',
  RECEIVED: 'Received',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
  POSTED: 'Posted',
  ACTIVE: 'Active',
  RELEASED: 'Released',
  FULFILLED: 'Fulfilled',
};

export function documentStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Unknown';
  return STATUS_LABELS[status.toUpperCase()] ?? status;
}

export type DocumentStatusVariant = 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive' | 'info';

export function documentStatusVariant(status: string | null | undefined): DocumentStatusVariant {
  switch (status?.toUpperCase()) {
    case 'DRAFT':
      return 'outline';
    case 'SUBMITTED':
    case 'PARTIALLY_RECEIVED':
      return 'warning';
    case 'APPROVED':
    case 'SENT':
      return 'info';
    case 'REJECTED':
    case 'CANCELLED':
      return 'destructive';
    case 'RECEIVED':
    case 'CLOSED':
    case 'POSTED':
    case 'CONVERTED':
      return 'success';
    default:
      return 'default';
  }
}

export function canEditDocument(status: string | null | undefined): boolean {
  return status?.toUpperCase() === 'DRAFT';
}

function toScaled(value: string): bigint {
  const raw = value.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(raw)) throw new Error(`Invalid decimal: ${value}`);
  const [whole, fraction = ''] = raw.split('.');
  return BigInt(whole) * FACTOR + BigInt((fraction + '000000').slice(0, SCALE));
}

function fromScaled(value: bigint): string {
  return `${value / FACTOR}.${(value % FACTOR).toString().padStart(SCALE, '0')}`;
}

export function purchaseLineTotal(quantity: string, unitPrice: string): string {
  return fromScaled((toScaled(quantity) * toScaled(unitPrice)) / FACTOR);
}

export function remainingOf(ordered: string, received: string): string {
  return fromScaled(toScaled(ordered) - toScaled(received));
}

export interface VarianceLike {
  quantityVariance: string;
  priceVariance: string;
}

export function hasVariance(line: VarianceLike): boolean {
  return (
    line.quantityVariance.replace(/^[-+]/, '').replace(/0/g, '').replace('.', '') !== '' ||
    line.priceVariance.replace(/^[-+]/, '').replace(/0/g, '').replace('.', '') !== ''
  );
}

export function formatVariance(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('-') || /^0+(?:\.0+)?$/.test(trimmed)) return trimmed;
  return `+${trimmed}`;
}
