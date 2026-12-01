import { describe, expect, it } from 'vitest';
import type { Category, Product, UnitConversion } from '../api/types';
import {
  EMPTY_PRODUCTS_SEARCH,
  filterProducts,
  formatMoney,
  hasActiveFilter,
  hasExplicitConversion,
  isServiceProduct,
  normalizeProductType,
  productTypeLabel,
  productsSearchFromParams,
} from './catalog';

const categories: Category[] = [
  {
    id: 'cat-1',
    code: 'RAW',
    name: 'Raw materials',
    description: null,
    status: 'active',
    createdAt: '2026-01-01',
  },
];

const products: Product[] = [
  {
    id: 'p1',
    sku: 'DESK-001',
    name: 'Desk',
    description: 'Wooden desk',
    productType: 'finished_good',
    categoryId: 'cat-1',
    baseUnitId: 'u1',
    purchasePrice: '10.50',
    salesPrice: '20.00',
    currency: 'BDT',
    inventoryTracking: true,
    barcode: null,
    reorderPoint: null,
    purchaseUnitId: null,
    salesUnitId: null,
    status: 'active',
    createdAt: '2026-01-01',
  },
  {
    id: 'p2',
    sku: 'SERV-001',
    name: 'Assembly service',
    description: null,
    productType: 'service',
    categoryId: null,
    baseUnitId: 'u1',
    purchasePrice: null,
    salesPrice: null,
    currency: 'BDT',
    inventoryTracking: false,
    barcode: null,
    reorderPoint: null,
    purchaseUnitId: null,
    salesUnitId: null,
    status: 'inactive',
    createdAt: '2026-01-02',
  },
];

const conversions: UnitConversion[] = [
  {
    id: 'c1',
    fromUnitId: 'u1',
    toUnitId: 'u2',
    factor: '1000.000000',
    createdAt: '2026-01-01',
  },
];

describe('product types', () => {
  it('resolves stable values and human labels consistently', () => {
    expect(productTypeLabel('finished_good')).toBe('Finished Product');
    expect(productTypeLabel('Finished Good')).toBe('Finished Product');
    expect(normalizeProductType('FINISHED_GOOD')).toBe('finished_good');
    expect(isServiceProduct('service')).toBe(true);
    expect(isServiceProduct('Service')).toBe(true);
    expect(isServiceProduct('finished_good')).toBe(false);
  });
});

describe('products search', () => {
  it('reads only known string parameters from the URL', () => {
    expect(
      productsSearchFromParams({ q: 'desk', type: 'finished_good', category: 5, status: 'active' }),
    ).toEqual({ q: 'desk', type: 'finished_good', category: '', status: 'active' });
    expect(hasActiveFilter(EMPTY_PRODUCTS_SEARCH)).toBe(false);
    expect(hasActiveFilter({ ...EMPTY_PRODUCTS_SEARCH, q: 'desk' })).toBe(true);
  });

  it('filters by query, type, category and status', () => {
    expect(filterProducts(products, { ...EMPTY_PRODUCTS_SEARCH, q: 'desk' })).toHaveLength(1);
    expect(
      filterProducts(products, { ...EMPTY_PRODUCTS_SEARCH, type: 'service' }),
    ).toEqual([products[1]]);
    expect(
      filterProducts(products, { ...EMPTY_PRODUCTS_SEARCH, category: 'cat-1' }),
    ).toEqual([products[0]]);
    expect(
      filterProducts(products, { ...EMPTY_PRODUCTS_SEARCH, status: 'inactive' }),
    ).toEqual([products[1]]);
    expect(filterProducts(products, EMPTY_PRODUCTS_SEARCH, categories)).toHaveLength(2);
  });
});

describe('unit conversions', () => {
  it('recognises only an explicit conversion in the recorded direction', () => {
    expect(hasExplicitConversion(conversions, 'u1', 'u2')).toBe(true);
    expect(hasExplicitConversion(conversions, 'u2', 'u1')).toBe(false);
    expect(hasExplicitConversion(conversions, 'u1', 'u3')).toBe(false);
    expect(hasExplicitConversion([], 'u1', 'u2')).toBe(false);
  });
});

describe('formatMoney', () => {
  it('shows an em dash for missing prices and keeps decimal strings intact', () => {
    expect(formatMoney(null, 'BDT')).toBe('—');
    expect(formatMoney('10.50', 'BDT')).toBe('10.50 BDT');
  });
});
