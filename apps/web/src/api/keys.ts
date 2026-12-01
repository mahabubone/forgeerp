export const authKeys = {
  me: ['auth', 'me'] as const,
};

export const organizationKeys = {
  all: ['organizations'] as const,
  me: ['organizations', 'me'] as const,
  members: ['organizations', 'me', 'members'] as const,
};

export const roleKeys = {
  all: ['roles'] as const,
};

export const catalogKeys = {
  units: ['units'] as const,
  conversions: ['units', 'conversions'] as const,
  categories: ['categories'] as const,
  products: ['products'] as const,
  product: (id: string) => ['products', id] as const,
  tracking: (id: string) => ['products', id, 'tracking'] as const,
};

export const partnerKeys = {
  customers: ['customers'] as const,
  suppliers: ['suppliers'] as const,
};

export const inventoryKeys = {
  warehouses: ['warehouses'] as const,
  locations: (warehouseId: string) => ['warehouses', warehouseId, 'locations'] as const,
  stock: (query?: string) => ['stock', query ?? ''] as const,
  productStock: (productId: string) => ['stock', 'product', productId] as const,
  movements: (query?: string) => ['stock-movements', query ?? ''] as const,
  reconciliation: (balanceId: string) => ['stock-balances', balanceId, 'reconciliation'] as const,
  reservations: (query?: string) => ['reservations', query ?? ''] as const,
};
