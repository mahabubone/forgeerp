import { describe, expect, it } from 'vitest';
import type {
  Reservation,
  StockBalance,
  StockMovement,
} from '../api/types';
import {
  availableQuantity,
  canReleaseReservation,
  quantityExceedsAvailable,
  filterReservations,
  filterStockBalances,
  filterStockMovements,
  incomingNotice,
  inventoryQueryString,
  isValidMovementDate,
  movementDirectionLabel,
  movementTypeLabel,
  reconcileBalances,
  reservationStatusLabel,
  validateCode,
} from './inventory';

const balances: StockBalance[] = [
  {
    id: 'b1',
    productId: 'p1',
    warehouseId: 'w1',
    onHand: '10.000000',
    reserved: '3.000000',
    available: '7.000000',
    incoming: '0.000000',
    averageCost: '12.500000',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'b2',
    productId: 'p2',
    warehouseId: 'w2',
    onHand: '2',
    reserved: '0',
    available: '2',
    incoming: '0',
    averageCost: '0',
    updatedAt: '2026-01-02T00:00:00Z',
  },
];

const movements: StockMovement[] = [
  {
    id: 'm1',
    productId: 'p1',
    warehouseId: 'w1',
    movementType: 'opening_balance',
    direction: 'IN',
    quantity: '10.000000',
    unitCost: '12.500000',
    balanceAfter: '10.000000',
    movementDate: '2026-01-05',
    sourceType: 'manual',
    sourceReference: 'OPEN-1',
    createdAt: '2026-01-05T10:00:00Z',
  },
  {
    id: 'm2',
    productId: 'p2',
    warehouseId: 'w2',
    movementType: 'opening_balance',
    direction: 'IN',
    quantity: '2',
    unitCost: null,
    balanceAfter: '2',
    movementDate: '2026-02-10',
    sourceType: null,
    sourceReference: null,
    createdAt: '2026-02-10T10:00:00Z',
  },
];

const reservations: Reservation[] = [
  {
    id: 'r1',
    productId: 'p1',
    warehouseId: 'w1',
    quantity: '3',
    status: 'active',
    sourceType: 'manual',
    sourceReference: 'ORDER-9',
    requestId: 'req-123',
    createdAt: '2026-01-06',
    releasedAt: null,
    releaseReason: null,
  },
  {
    id: 'r2',
    productId: 'p2',
    warehouseId: 'w2',
    quantity: '1',
    status: 'released',
    sourceType: 'manual',
    sourceReference: 'ORDER-10',
    requestId: null,
    createdAt: '2026-01-07',
    releasedAt: '2026-01-08',
    releaseReason: 'Cancelled',
  },
];

describe('available quantity', () => {
  it('subtracts reserved from on-hand using decimal strings, not floats', () => {
    expect(availableQuantity('10', '3')).toBe('7');
    expect(availableQuantity('10.000000', '3.5')).toBe('6.5');
    expect(availableQuantity('0.3', '0.1')).toBe('0.2');
    expect(availableQuantity('2', '5')).toBe('-3');
  });
});

describe('reservation quantity rules', () => {
  it('rejects a quantity above available stock without using floats', () => {
    expect(quantityExceedsAvailable('3', '7')).toBe(false);
    expect(quantityExceedsAvailable('7', '7')).toBe(false);
    expect(quantityExceedsAvailable('7.000001', '7')).toBe(true);
    expect(quantityExceedsAvailable('0.3', '0.1')).toBe(true);
    expect(quantityExceedsAvailable('3', '-1')).toBe(true);
  });
});

describe('incoming labeling', () => {
  it('always states that incoming is expected stock excluded from availability', () => {
    const notice = incomingNotice();
    expect(notice).toContain('not on-hand');
    expect(notice).toContain('available');
  });
});

describe('movement presentation', () => {
  it('labels directions and known movement types', () => {
    expect(movementDirectionLabel('IN')).toBe('Inbound');
    expect(movementDirectionLabel('OUT')).toBe('Outbound');
    expect(movementTypeLabel('opening_balance')).toBe('Opening balance');
    expect(movementTypeLabel('custom_type')).toBe('custom_type');
  });
});

describe('reconciliation', () => {
  it('treats zero and zero-valued decimals as balanced', () => {
    expect(reconcileBalances('10', '10', '0')).toBe('balanced');
    expect(reconcileBalances('10', '10', '0.000000')).toBe('balanced');
    expect(reconcileBalances('10', '9', '-1')).toBe('mismatch');
  });

  it('compares stored and computed values when no difference is supplied', () => {
    expect(reconcileBalances('10.5', '10.50', undefined)).toBe('balanced');
    expect(reconcileBalances('10', '9.999999', undefined)).toBe('mismatch');
  });
});

describe('reservation status', () => {
  it('only allows releasing active reservations', () => {
    expect(canReleaseReservation('active')).toBe(true);
    expect(canReleaseReservation('ACTIVE')).toBe(true);
    expect(canReleaseReservation('released')).toBe(false);
    expect(canReleaseReservation('fulfilled')).toBe(false);
    expect(reservationStatusLabel('released')).toBe('Released');
  });
});

describe('inventory filters', () => {
  it('filters stock balances by product and warehouse', () => {
    expect(filterStockBalances(balances, { productId: 'p1' })).toEqual([balances[0]]);
    expect(filterStockBalances(balances, { warehouseId: 'w2' })).toEqual([balances[1]]);
    expect(filterStockBalances(balances, {})).toHaveLength(2);
  });

  it('filters movements by type, warehouse and inclusive date range', () => {
    expect(
      filterStockMovements(movements, { movementType: 'opening_balance', warehouseId: 'w1' }),
    ).toEqual([movements[0]]);
    expect(
      filterStockMovements(movements, { fromDate: '2026-02-01', toDate: '2026-02-28' }),
    ).toEqual([movements[1]]);
    expect(filterStockMovements(movements, { fromDate: '2026-02-01' })).toEqual([movements[1]]);
  });

  it('filters reservations by status and source reference substring', () => {
    expect(filterReservations(reservations, { status: 'released' })).toEqual([reservations[1]]);
    expect(filterReservations(reservations, { sourceReference: 'order-1' })).toEqual([
      reservations[1],
    ]);
    expect(filterReservations(reservations, { productId: 'p1', warehouseId: 'w1' })).toEqual([
      reservations[0],
    ]);
  });
});

describe('query strings', () => {
  it('omits blank values so filters are not sent as empty parameters', () => {
    expect(
      inventoryQueryString({ productId: 'p1', warehouseId: '', status: 'active' }),
    ).toBe('productId=p1&status=active');
    expect(inventoryQueryString({})).toBe('');
  });
});

describe('code validation', () => {
  it('requires a code and rejects duplicates within the same scope', () => {
    expect(validateCode('', [], 'Warehouse code')).toBe('Warehouse code is required.');
    expect(validateCode('RAW', ['RAW'], 'Warehouse code')).toBe(
      'That warehouse code already exists.',
    );
    expect(validateCode('FG', ['RAW'], 'Warehouse code')).toBeNull();
  });
});

describe('movement date validation', () => {
  it('accepts real YYYY-MM-DD dates only', () => {
    expect(isValidMovementDate('2026-02-28')).toBe(true);
    expect(isValidMovementDate('2028-02-29')).toBe(true);
    expect(isValidMovementDate('2026-02-30')).toBe(false);
    expect(isValidMovementDate('2026/02/28')).toBe(false);
    expect(isValidMovementDate('')).toBe(false);
  });
});
