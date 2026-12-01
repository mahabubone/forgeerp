import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Bom, Product, Unit, Warehouse } from '../../api/types';

export function useManufacturingLookups() {
  const products = useQuery({
    queryKey: ['manufacturing', 'products'],
    queryFn: () => api.get<Product[]>('/products?status=active'),
  });
  const units = useQuery({
    queryKey: ['manufacturing', 'units'],
    queryFn: () => api.get<Unit[]>('/units?status=active'),
  });
  const warehouses = useQuery({
    queryKey: ['manufacturing', 'warehouses'],
    queryFn: () => api.get<Warehouse[]>('/warehouses?status=active'),
  });
  const boms = useQuery({
    queryKey: ['manufacturing', 'boms', 'active'],
    queryFn: () => api.get<Bom[]>('/boms?status=ACTIVE'),
  });

  return {
    products: products.data ?? [],
    units: units.data ?? [],
    warehouses: warehouses.data ?? [],
    boms: boms.data ?? [],
    isLoading: products.isPending || units.isPending || warehouses.isPending || boms.isPending,
    error: products.error ?? units.error ?? warehouses.error ?? boms.error,
  };
}