import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Product, Supplier, Unit, Warehouse } from '../../api/types';

export function useProcurementLookups() {
  const products = useQuery({
    queryKey: ['procurement', 'products'],
    queryFn: () => api.get<Product[]>('/products?status=active'),
  });
  const units = useQuery({
    queryKey: ['procurement', 'units'],
    queryFn: () => api.get<Unit[]>('/units?status=active'),
  });
  const warehouses = useQuery({
    queryKey: ['procurement', 'warehouses'],
    queryFn: () => api.get<Warehouse[]>('/warehouses?status=active'),
  });
  const suppliers = useQuery({
    queryKey: ['procurement', 'suppliers'],
    queryFn: () => api.get<Supplier[]>('/suppliers?status=active'),
  });

  return {
    products: products.data ?? [],
    units: units.data ?? [],
    warehouses: warehouses.data ?? [],
    suppliers: suppliers.data ?? [],
    isLoading:
      products.isPending || units.isPending || warehouses.isPending || suppliers.isPending,
    error: products.error ?? units.error ?? warehouses.error ?? suppliers.error,
  };
}
