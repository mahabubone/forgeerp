import type { Category, Product, UnitConversion } from '../api/types';

export const PRODUCT_TYPES = [
  { value: 'raw_material', label: 'Raw Material' },
  { value: 'semi_finished', label: 'Semi-Finished Product' },
  { value: 'finished_good', label: 'Finished Product' },
  { value: 'consumable', label: 'Consumable' },
  { value: 'spare_part', label: 'Spare Part' },
  { value: 'service', label: 'Service' },
] as const;

function normalizeToken(value: string | null | undefined): string {
  return (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Map any casing/spacing variant to the canonical product type value used by forms. */
export function normalizeProductType(value: string | null | undefined): string {
  const token = normalizeToken(value);
  return PRODUCT_TYPES.find((type) => normalizeToken(type.value) === token)?.value ?? value ?? '';
}

export function productTypeLabel(value: string | null | undefined): string {
  const token = normalizeToken(value);
  return (
    PRODUCT_TYPES.find((type) => normalizeToken(type.value) === token)?.label ??
    value ??
    'Unknown'
  );
}

/** Services are never stock-managed (CAT-003). */
export function isServiceProduct(productType: string | null | undefined): boolean {
  return normalizeToken(productType) === 'service';
}

export interface ProductsSearch {
  q: string;
  type: string;
  category: string;
  status: string;
}

export const EMPTY_PRODUCTS_SEARCH: ProductsSearch = {
  q: '',
  type: '',
  category: '',
  status: '',
};

/** TanStack Router search validation for the product list URL. */
export function productsSearchFromParams(search: Record<string, unknown>): ProductsSearch {
  const read = (key: keyof ProductsSearch): string =>
    typeof search[key] === 'string' ? String(search[key]) : '';
  return {
    q: read('q'),
    type: read('type'),
    category: read('category'),
    status: read('status'),
  };
}

export function hasActiveFilter(search: ProductsSearch): boolean {
  return Boolean(search.q || search.type || search.category || search.status);
}

/** Client-side filtering keeps the list usable without guessing API filter parameter names. */
export function filterProducts(
  products: readonly Product[],
  search: ProductsSearch,
  categories: readonly Category[] = [],
): Product[] {
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const query = search.q.trim().toLowerCase();

  return products.filter((product) => {
    if (search.type && normalizeToken(product.productType) !== normalizeToken(search.type)) {
      return false;
    }
    if (search.category && product.categoryId !== search.category) return false;
    if (
      search.status &&
      product.status.toLowerCase() !== search.status.toLowerCase()
    ) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      product.sku,
      product.name,
      product.description ?? '',
      categoryNames.get(product.categoryId ?? '') ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

/** Explicit directional conversions only; no inference or reverse reuse. */
export function hasExplicitConversion(
  conversions: readonly UnitConversion[],
  fromUnitId: string,
  toUnitId: string,
): boolean {
  return conversions.some(
    (conversion) =>
      conversion.fromUnitId === fromUnitId && conversion.toUnitId === toUnitId,
  );
}

export function formatMoney(value: string | null | undefined, currency: string | undefined): string {
  const amount = (value ?? '').trim();
  if (!amount) return '—';
  return currency ? `${amount} ${currency}` : amount;
}
