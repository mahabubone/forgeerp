import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys, inventoryKeys } from '../../api/keys';
import type { Product, ProductStockDetail, Reconciliation, StockBalance, Warehouse } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState } from '../../components/StateViews';
import {
  availableQuantity,
  incomingNotice,
  movementDirectionLabel,
  movementTypeLabel,
  reconcileBalances,
} from '../../lib/inventory';

function ReconciliationCell({ balanceId }: { balanceId: string }) {
  const query = useQuery({
    queryKey: inventoryKeys.reconciliation(balanceId),
    queryFn: () => api.get<Reconciliation>(`/stock-balances/${encodeURIComponent(balanceId)}/reconciliation`),
    retry: false,
  });

  if (query.isPending) return <span className="text-xs text-muted-foreground">Checking…</span>;
  if (query.isError) return <span className="text-xs text-muted-foreground">Unavailable</span>;
  const result = reconcileBalances(query.data.stored, query.data.computed, query.data.difference);
  return (
    <Badge variant={result === 'balanced' ? 'success' : 'destructive'}>
      {result === 'balanced' ? 'Balanced' : `Difference ${query.data.difference}`}
    </Badge>
  );
}

export function ProductStockDetailPage() {
  const { productId } = useParams({ from: '/_authenticated/inventory/stock/products/$productId' });
  const { hasPermission } = useAuth();
  const canView = hasPermission(PERMISSION.inventoryView);
  const canViewProducts = hasPermission([PERMISSION.productView, PERMISSION.productManage]);

  const detailQuery = useQuery({
    queryKey: inventoryKeys.productStock(productId),
    queryFn: () => api.get<ProductStockDetail>(`/stock/products/${encodeURIComponent(productId)}`),
    enabled: canView,
  });
  const productQuery = useQuery({
    queryKey: catalogKeys.product(productId),
    queryFn: () => api.get<Product>(`/products/${encodeURIComponent(productId)}`),
    enabled: canViewProducts,
    retry: false,
  });
  const warehousesQuery = useQuery({
    queryKey: inventoryKeys.warehouses,
    queryFn: () => api.get<Warehouse[]>('/warehouses'),
    enabled: canView,
  });

  if (!canView) {
    return <ErrorState title="Access restricted" message="You need inventory view permission to see stock details." />;
  }
  if (detailQuery.isPending) return <LoadingState label="Loading product stock…" />;
  if (detailQuery.isError) {
    return (
      <ErrorState
        title="Could not load stock detail"
        message={getErrorMessage(detailQuery.error, 'Stock detail is unavailable.')}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const detail = detailQuery.data;
  const warehouseName = (id: string) =>
    (warehousesQuery.data ?? []).find((warehouse) => warehouse.id === id)?.name ?? id;
  const productLabel = productQuery.data?.name ?? productQuery.data?.sku ?? productId;

  return (
    <div>
      <div className="mb-5">
        <Link to="/inventory/stock" className="text-xs font-medium text-primary hover:underline">
          ← Back to stock overview
        </Link>
        <h1 className="mt-1">{productLabel}</h1>
        <p className="mt-1 text-xs text-muted-foreground">Balances, movements and reconciliation by warehouse.</p>
      </div>

      <Alert variant="info" className="mb-4" title="Incoming is informational">
        {incomingNotice()}
      </Alert>

      <Card>
        <CardHeader><CardTitle>Balances by warehouse</CardTitle></CardHeader>
        <CardContent className="px-0 py-0">
          {detail.balances.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No stock balances for this product. Post an opening balance from Stock Overview.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                  <TableHead className="text-right">Reserved</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Incoming (expected)</TableHead>
                  <TableHead className="text-right">Average cost</TableHead>
                  <TableHead>Reconciliation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.balances.map((balance: StockBalance) => (
                  <TableRow key={balance.id}>
                    <TableCell>{warehouseName(balance.warehouseId)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{balance.onHand}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{balance.reserved}</TableCell>
                    <TableCell className="text-right font-mono text-xs font-medium">
                      {balance.available || availableQuantity(balance.onHand, balance.reserved)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {balance.incoming}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">{balance.averageCost}</TableCell>
                    <TableCell><ReconciliationCell balanceId={balance.id} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Recent movements</CardTitle>
          <p className="text-xs text-muted-foreground">Posted movements are immutable.</p>
        </CardHeader>
        <CardContent className="px-0 py-0">
          {detail.movements.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">
              No movements recorded for this product.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead className="text-right">Unit cost</TableHead>
                  <TableHead className="text-right">Balance after</TableHead>
                  <TableHead>Source</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.movements.map((movement) => (
                  <TableRow key={movement.id}>
                    <TableCell className="text-xs">{movement.movementDate}</TableCell>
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
          )}
        </CardContent>
      </Card>

      {warehousesQuery.isError ? (
        <Alert variant="warning" className="mt-4" title="Warehouse names unavailable">
          {getErrorMessage(warehousesQuery.error, 'Warehouse identifiers are shown instead.')}
        </Alert>
      ) : null}
      {productQuery.isError ? (
        <Alert variant="warning" className="mt-4" title="Product details unavailable">
          {getErrorMessage(productQuery.error, 'The product identifier is shown instead.')}
        </Alert>
      ) : null}
      <p className="mt-4 text-xs text-muted-foreground">Movement history is read-only.</p>
    </div>
  );
}
