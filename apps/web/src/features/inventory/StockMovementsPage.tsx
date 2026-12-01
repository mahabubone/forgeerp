import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys, inventoryKeys } from '../../api/keys';
import type { Product, StockMovement, Warehouse } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, NoResultsState, PageHeader } from '../../components/StateViews';
import { filterStockMovements, inventoryQueryString, movementDirectionLabel, movementTypeLabel } from '../../lib/inventory';

interface Filters {
  productId: string;
  warehouseId: string;
  movementType: string;
  fromDate: string;
  toDate: string;
}

const EMPTY_FILTERS: Filters = {
  productId: '',
  warehouseId: '',
  movementType: '',
  fromDate: '',
  toDate: '',
};

export function StockMovementsPage() {
  const { hasPermission } = useAuth();
  const canView = hasPermission(PERMISSION.inventoryView);
  const canViewProducts = hasPermission([PERMISSION.productView, PERMISSION.productManage]);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  const params = inventoryQueryString(filters);
  const movementsQuery = useQuery({
    queryKey: inventoryKeys.movements(params),
    queryFn: () => api.get<StockMovement[]>(`/stock-movements${params ? `?${params}` : ''}`),
    enabled: canView,
  });
  const warehousesQuery = useQuery({
    queryKey: inventoryKeys.warehouses,
    queryFn: () => api.get<Warehouse[]>('/warehouses'),
    enabled: canView,
  });
  const productsQuery = useQuery({
    queryKey: catalogKeys.products,
    queryFn: () => api.get<Product[]>('/products'),
    enabled: canViewProducts,
    retry: false,
  });

  const movements = movementsQuery.data ?? [];
  const visible = filterStockMovements(movements, filters);
  const warehouses = warehousesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? id;
  const warehouseName = (id: string) => warehouses.find((warehouse) => warehouse.id === id)?.name ?? id;
  const knownTypes = Array.from(
    new Set([...movements.map((movement) => movement.movementType), 'opening_balance']),
  );

  function set(key: keyof Filters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Stock Movements" description="Immutable record of stock changes." />
        <EmptyState title="Access restricted" description="You need inventory view permission to see movements." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Stock Movements"
        description="Every stock change is recorded here. Posted movements cannot be edited or deleted."
      />

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 py-3">
          <div className="w-48 space-y-1">
            <Label htmlFor="movement-product" className="sr-only">Filter by product</Label>
            <Select
              id="movement-product"
              value={filters.productId}
              onChange={(event) => set('productId', event.target.value)}
            >
              <option value="">All products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>
              ))}
              {filters.productId && !products.some((product) => product.id === filters.productId) ? (
                <option value={filters.productId}>{productName(filters.productId)}</option>
              ) : null}
            </Select>
          </div>
          <div className="w-44 space-y-1">
            <Label htmlFor="movement-warehouse" className="sr-only">Filter by warehouse</Label>
            <Select
              id="movement-warehouse"
              value={filters.warehouseId}
              onChange={(event) => set('warehouseId', event.target.value)}
            >
              <option value="">All warehouses</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
              ))}
              {filters.warehouseId && !warehouses.some((item) => item.id === filters.warehouseId) ? (
                <option value={filters.warehouseId}>{warehouseName(filters.warehouseId)}</option>
              ) : null}
            </Select>
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="movement-type" className="sr-only">Filter by type</Label>
            <Select
              id="movement-type"
              value={filters.movementType}
              onChange={(event) => set('movementType', event.target.value)}
            >
              <option value="">All types</option>
              {knownTypes.map((type) => (
                <option key={type} value={type}>{movementTypeLabel(type)}</option>
              ))}
            </Select>
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="movement-from" className="sr-only">From date</Label>
            <Input
              id="movement-from"
              type="date"
              value={filters.fromDate}
              onChange={(event) => set('fromDate', event.target.value)}
            />
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="movement-to" className="sr-only">To date</Label>
            <Input
              id="movement-to"
              type="date"
              value={filters.toDate}
              onChange={(event) => set('toDate', event.target.value)}
            />
          </div>
          {Object.values(filters).some(Boolean) ? (
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {movementsQuery.isPending ? <LoadingState label="Loading movements…" /> : null}
      {movementsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(movementsQuery.error, 'Could not load movements.')}
          onRetry={() => void movementsQuery.refetch()}
        />
      ) : null}
      {movementsQuery.isSuccess && movements.length === 0 ? (
        <EmptyState
          title="No movements yet"
          description="Stock movements appear when an opening balance is posted or a source document creates one."
        />
      ) : null}
      {movements.length > 0 && visible.length === 0 ? (
        <NoResultsState onClear={() => setFilters(EMPTY_FILTERS)} />
      ) : null}

      {visible.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Unit cost</TableHead>
                  <TableHead className="text-right">Balance after</TableHead>
                  <TableHead>Source reference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((movement) => (
                  <TableRow key={movement.id}>
                    <TableCell className="text-xs">{movement.movementDate}</TableCell>
                    <TableCell>{productName(movement.productId)}</TableCell>
                    <TableCell>{warehouseName(movement.warehouseId)}</TableCell>
                    <TableCell>{movementTypeLabel(movement.movementType)}</TableCell>
                    <TableCell>
                      <Badge variant={movement.direction === 'IN' ? 'success' : 'secondary'}>
                        {movementDirectionLabel(movement.direction)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{movement.quantity}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{movement.unitCost || '—'}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{movement.balanceAfter}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {[movement.sourceType, movement.sourceReference].filter(Boolean).join(': ') || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardContent className="border-t py-2 text-xs text-muted-foreground">
            Showing {visible.length} of {movements.length} movements
          </CardContent>
        </Card>
      ) : null}

      {productsQuery.isError || warehousesQuery.isError ? (
        <Alert variant="warning" className="mt-4" title="Some names are unavailable">
          Identifiers are shown where reference data could not be loaded.
        </Alert>
      ) : null}
    </div>
  );
}
