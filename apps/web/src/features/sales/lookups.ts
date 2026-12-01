import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { Customer, Product, Supplier, Unit, Warehouse } from '../../api/types';

export function useSalesLookups() {
  const customers = useQuery({
    queryKey: ['sales', 'customers'],
    queryFn: () => api.get<Customer[]>('/customers?status=active'),
  });
  const products = useQuery({
    queryKey: ['sales', 'products'],
    queryFn: () => api.get<Product[]>('/products?status=active'),
  });
  const units = useQuery({
    queryKey: ['sales', 'units'],
    queryFn: () => api.get<Unit[]>('/units?status=active'),
  });
  const warehouses = useQuery({
    queryKey: ['sales', 'warehouses'],
    queryFn: () => api.get<Warehouse[]>('/warehouses?status=active'),
  });
  const suppliers = useQuery({
    queryKey: ['sales', 'suppliers'],
    queryFn: () => api.get<Supplier[]>('/suppliers?status=active'),
  });

  return {
    customers: customers.data ?? [],
    products: products.data ?? [],
    units: units.data ?? [],
    warehouses: warehouses.data ?? [],
    suppliers: suppliers.data ?? [],
    isLoading: customers.isPending || products.isPending || units.isPending || warehouses.isPending || suppliers.isPending,
    error: customers.error ?? products.error ?? units.error ?? warehouses.error ?? suppliers.error,
  };
}