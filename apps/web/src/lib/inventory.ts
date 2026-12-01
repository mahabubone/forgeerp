import type { Reservation, StockBalance, StockMovement } from '../api/types';
import { subtractDecimals } from './decimal';

/** Available = on-hand minus reserved. Incoming is deliberately excluded. */
export function availableQuantity(onHand: string, reserved: string): string {
  return subtractDecimals(onHand, reserved);
}

/** Compare a requested reservation with available stock using exact decimals. */
export function quantityExceedsAvailable(quantity: string, available: string): boolean {
  return subtractDecimals(available, quantity).startsWith('-');
}

export function incomingNotice(): string {
  return 'Incoming is expected from open documents. It is not on-hand and is excluded from available stock.';
}

const DIRECTION_LABELS: Record<string, string> = {
  IN: 'Inbound',
  OUT: 'Outbound',
};

export function movementDirectionLabel(direction: string | null | undefined): string {
  if (!direction) return 'Unknown';
  return DIRECTION_LABELS[direction] ?? direction;
}

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  opening_balance: 'Opening balance',
};

export function movementTypeLabel(type: string | null | undefined): string {
  if (!type) return 'Unknown';
  return MOVEMENT_TYPE_LABELS[type] ?? type;
}

export type ReconciliationResult = 'balanced' | 'mismatch';

/** Prefer the server difference; fall back to exact decimal subtraction. */
export function reconcileBalances(
  stored: string,
  computed: string,
  difference?: string | null,
): ReconciliationResult {
  const raw = difference?.trim() ? difference : subtractDecimals(stored, computed);
  return /^0+(?:\.0+)?$/.test(raw.trim()) ? 'balanced' : 'mismatch';
}

export function canReleaseReservation(status: string | null | undefined): boolean {
  return (status ?? '').trim().toLowerCase() === 'active';
}

export function reservationStatusLabel(status: string | null | undefined): string {
  const value = (status ?? '').trim();
  if (!value) return 'Unknown';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export interface StockFilters {
  productId?: string;
  warehouseId?: string;
}

export function filterStockBalances(
  balances: readonly StockBalance[],
  filters: StockFilters,
): StockBalance[] {
  return balances.filter(
    (balance) =>
      (!filters.productId || balance.productId === filters.productId) &&
      (!filters.warehouseId || balance.warehouseId === filters.warehouseId),
  );
}

export interface MovementFilters extends StockFilters {
  movementType?: string;
  fromDate?: string;
  toDate?: string;
}

export function filterStockMovements(
  movements: readonly StockMovement[],
  filters: MovementFilters,
): StockMovement[] {
  return movements.filter((movement) => {
    if (filters.productId && movement.productId !== filters.productId) return false;
    if (filters.warehouseId && movement.warehouseId !== filters.warehouseId) return false;
    if (filters.movementType && movement.movementType !== filters.movementType) return false;
    if (filters.fromDate && movement.movementDate < filters.fromDate) return false;
    if (filters.toDate && movement.movementDate > filters.toDate) return false;
    return true;
  });
}

export interface ReservationFilters extends StockFilters {
  status?: string;
  sourceReference?: string;
}

export function filterReservations(
  reservations: readonly Reservation[],
  filters: ReservationFilters,
): Reservation[] {
  const reference = (filters.sourceReference ?? '').trim().toLowerCase();
  return reservations.filter((reservation) => {
    if (filters.productId && reservation.productId !== filters.productId) return false;
    if (filters.warehouseId && reservation.warehouseId !== filters.warehouseId) return false;
    if (
      filters.status &&
      reservation.status.toLowerCase() !== filters.status.toLowerCase()
    ) {
      return false;
    }
    if (reference && !(reservation.sourceReference ?? '').toLowerCase().includes(reference)) {
      return false;
    }
    return true;
  });
}

/** Build API query strings without sending empty filter values. */
export function inventoryQueryString(filters: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed) params.set(key, trimmed);
  }
  return params.toString();
}

export function validateCode(
  value: string,
  existingCodes: readonly string[],
  label: string,
): string | null {
  const code = value.trim();
  if (!code) return `${label} is required.`;
  if (existingCodes.some((existing) => existing.trim().toUpperCase() === code.toUpperCase())) {
    return `That ${label.toLowerCase()} already exists.`;
  }
  return null;
}

/** Strict calendar-date validation for movement dates (YYYY-MM-DD). */
export function isValidMovementDate(value: string | null | undefined): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? '').trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
