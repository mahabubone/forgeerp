import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Label,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys, inventoryKeys } from '../../api/keys';
import {
  isActiveStatus,
  type Product,
  type StockBalance,
  type StockMovement,
  type Unit,
  type Warehouse,
} from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  PageHeader,
} from '../../components/StateViews';
import { isPositiveDecimal, isValidDecimal } from '../../lib/decimal';
import {
  availableQuantity,
  filterStockBalances,
  incomingNotice,
  inventoryQueryString,
  isValidMovementDate,
} from '../../lib/inventory';

interface OpeningFormState {
  productId: string;
  warehouseId: string;
  quantity: string;
  unitCost: string;
  movementDate: string;
  reference: string;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StockOverviewPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(PERMISSION.inventoryView);
  const canPost = hasPermission(PERMISSION.inventoryReceive);
  const canViewProducts = hasPermission([PERMISSION.productView, PERMISSION.productManage]);

  const [productFilter, setProductFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [form, setForm] = useState<OpeningFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const params = inventoryQueryString({ productId: productFilter, warehouseId: warehouseFilter });
  const stockQuery = useQuery({
    queryKey: inventoryKeys.stock(params),
    queryFn: () => api.get<StockBalance[]>(`/stock${params ? `?${params}` : ''}`),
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
  });
  const unitsQuery = useQuery({
    queryKey: catalogKeys.units,
    queryFn: () => api.get<Unit[]>('/units'),
    enabled: canViewProducts,
  });

  const postMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<StockMovement>('/stock/opening-balance', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.warehouses });
      await queryClient.invalidateQueries({ queryKey: ['stock'] });
      await queryClient.invalidateQueries({ queryKey: ['stock-movements'] });
      await queryClient.invalidateQueries({ queryKey: ['stock-balances'] });
    },
  });

  const balances = stockQuery.data ?? [];
  const visible = filterStockBalances(balances, {
    productId: productFilter,
    warehouseId: warehouseFilter,
  });
  const warehouses = warehousesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const units = unitsQuery.data ?? [];
  const activeWarehouses = warehouses.filter((warehouse) => isActiveStatus(warehouse.status));
  const activeProducts = products.filter((product) => isActiveStatus(product.status));

  const productName = (id: string) =>
    products.find((product) => product.id === id)?.name ?? id;
  const warehouseName = (id: string) =>
    warehouses.find((warehouse) => warehouse.id === id)?.name ?? id;
  const productUnit = (balance: StockBalance) => {
    const product = products.find((item) => item.id === balance.productId);
    return product ? units.find((unit) => unit.id === product.baseUnitId)?.code ?? '—' : '—';
  };

  function openForm() {
    setFormError(null);
    setFeedback(null);
    setForm({
      productId: productFilter || activeProducts[0]?.id || '',
      warehouseId: warehouseFilter || activeWarehouses[0]?.id || '',
      quantity: '',
      unitCost: '',
      movementDate: today(),
      reference: '',
    });
  }

  function validateForm(): string | null {
    if (!form) return 'Complete the opening balance form.';
    if (!form.productId) return 'Choose an active product.';
    if (!form.warehouseId) return 'Choose an active warehouse.';
    if (!isPositiveDecimal(form.quantity, { maxScale: 6 })) {
      return 'Quantity must be a positive decimal with up to 6 places.';
    }
    if (!isValidDecimal(form.unitCost, { allowEmpty: true, maxScale: 6 })) {
      return 'Unit cost must be a non-negative decimal with up to 6 places.';
    }
    if (!isValidMovementDate(form.movementDate)) {
      return 'Movement date must be a valid YYYY-MM-DD date.';
    }
    return null;
  }

  async function postOpeningBalance() {
    const error = validateForm();
    if (error || !form) {
      setFormError(error);
      setConfirmOpen(false);
      return;
    }
    setFormError(null);
    try {
      const movement = await postMutation.mutateAsync({
        productId: form.productId,
        warehouseId: form.warehouseId,
        quantity: form.quantity.trim(),
        ...(form.unitCost.trim() ? { unitCost: form.unitCost.trim() } : {}),
        movementDate: form.movementDate,
        ...(form.reference.trim() ? { reference: form.reference.trim() } : {}),
      });
      setFeedback(`Opening balance posted as movement ${movement.id}.`);
      setConfirmOpen(false);
      setForm(null);
    } catch (cause) {
      setFormError(getErrorMessage(cause, 'Could not post this opening balance.'));
      setConfirmOpen(false);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Stock Overview" description="Stock balances by product and warehouse." />
        <EmptyState
          title="Access restricted"
          description="You need inventory view permission to see stock balances."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Stock Overview"
        description="On-hand, reserved and available stock. Incoming is expected stock, not physical stock."
        actions={
          canPost ? (
            <Button size="sm" onClick={openForm}>Post opening balance</Button>
          ) : null
        }
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Posted">
          {feedback}
        </Alert>
      ) : null}
      <Alert variant="info" className="mb-4" title="Incoming is informational">
        {incomingNotice()}
      </Alert>

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="stock-product" className="sr-only">Filter by product</Label>
            <Select
              id="stock-product"
              value={productFilter}
              onChange={(event) => setProductFilter(event.target.value)}
            >
              <option value="">All products</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.sku} — {product.name}
                </option>
              ))}
              {productFilter && !products.some((product) => product.id === productFilter) ? (
                <option value={productFilter}>{productName(productFilter)}</option>
              ) : null}
            </Select>
          </div>
          <div className="w-52 space-y-1">
            <Label htmlFor="stock-warehouse" className="sr-only">Filter by warehouse</Label>
            <Select
              id="stock-warehouse"
              value={warehouseFilter}
              onChange={(event) => setWarehouseFilter(event.target.value)}
            >
              <option value="">All warehouses</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
              ))}
              {warehouseFilter && !warehouses.some((item) => item.id === warehouseFilter) ? (
                <option value={warehouseFilter}>{warehouseName(warehouseFilter)}</option>
              ) : null}
            </Select>
          </div>
          {(productFilter || warehouseFilter) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setProductFilter('');
                setWarehouseFilter('');
              }}
            >
              Clear filters
            </Button>
          )}
        </CardContent>
      </Card>

      {stockQuery.isPending ? <LoadingState label="Loading stock balances…" /> : null}
      {stockQuery.isError ? (
        <ErrorState
          message={getErrorMessage(stockQuery.error, 'Could not load stock balances.')}
          onRetry={() => void stockQuery.refetch()}
        />
      ) : null}
      {stockQuery.isSuccess && balances.length === 0 ? (
        <EmptyState
          title="No stock balances yet"
          description="Post an opening balance to establish stock for a product in a warehouse."
          action={canPost ? <Button onClick={openForm}>Post opening balance</Button> : undefined}
        />
      ) : null}
      {balances.length > 0 && visible.length === 0 ? (
        <NoResultsState
          onClear={() => {
            setProductFilter('');
            setWarehouseFilter('');
          }}
        />
      ) : null}

      {visible.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                  <TableHead className="text-right">Reserved</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead className="text-right">Incoming (expected)</TableHead>
                  <TableHead className="text-right">Average cost</TableHead>
                  <TableHead>Unit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((balance) => (
                  <TableRow key={balance.id}>
                    <TableCell>
                      <Link
                        to="/inventory/stock/products/$productId"
                        params={{ productId: balance.productId }}
                        className="font-medium text-primary hover:underline"
                      >
                        {productName(balance.productId)}
                      </Link>
                    </TableCell>
                    <TableCell>{warehouseName(balance.warehouseId)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{balance.onHand}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{balance.reserved}</TableCell>
                    <TableCell
                      className="text-right font-mono text-xs font-medium"
                      title={`Calculated: ${availableQuantity(balance.onHand, balance.reserved)}`}
                    >
                      {balance.available}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs text-muted-foreground">
                      {balance.incoming}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {balance.averageCost}
                    </TableCell>
                    <TableCell><Badge variant="secondary">{productUnit(balance)}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardContent className="border-t py-2 text-xs text-muted-foreground">
            Showing {visible.length} of {balances.length} balances. Incoming is excluded from
            available.
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={form !== null}
        onOpenChange={(open) => {
          if (!open) setForm(null);
        }}
        title="Post opening balance"
        description="Creates an immutable movement and updates the stock balance together."
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button
              disabled={postMutation.isPending}
              onClick={() => {
                const error = validateForm();
                if (error) {
                  setFormError(error);
                  return;
                }
                setFormError(null);
                setConfirmOpen(true);
              }}
            >
              Review posting
            </Button>
          </>
        }
      >
        {form ? (
          <div className="space-y-4">
            {formError ? <Alert variant="error">{formError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="opening-product">Product</Label>
                <Select
                  id="opening-product"
                  value={form.productId}
                  onChange={(event) => setForm({ ...form, productId: event.target.value })}
                >
                  <option value="">Select product</option>
                  {activeProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} — {product.name}
                    </option>
                  ))}
                </Select>
                {!canViewProducts ? (
                  <p className="text-xs text-muted-foreground">
                    Product names require catalog view permission; select from available identifiers.
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opening-warehouse">Warehouse</Label>
                <Select
                  id="opening-warehouse"
                  value={form.warehouseId}
                  onChange={(event) => setForm({ ...form, warehouseId: event.target.value })}
                >
                  <option value="">Select warehouse</option>
                  {activeWarehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opening-quantity">Quantity</Label>
                <Input
                  id="opening-quantity"
                  inputMode="decimal"
                  value={form.quantity}
                  placeholder="0.000000"
                  onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opening-cost">Unit cost</Label>
                <Input
                  id="opening-cost"
                  inputMode="decimal"
                  value={form.unitCost}
                  placeholder="Optional"
                  onChange={(event) => setForm({ ...form, unitCost: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opening-date">Movement date</Label>
                <Input
                  id="opening-date"
                  type="date"
                  value={form.movementDate}
                  onChange={(event) => setForm({ ...form, movementDate: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opening-reference">Reference</Label>
                <Input
                  id="opening-reference"
                  value={form.reference}
                  placeholder="Optional"
                  onChange={(event) => setForm({ ...form, reference: event.target.value })}
                />
              </div>
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Post this opening balance?"
        description="The balance and its movement are posted together. Movements cannot be edited or deleted afterwards."
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              disabled={postMutation.isPending}
              onClick={() => void postOpeningBalance()}
            >
              {postMutation.isPending ? 'Posting…' : 'Confirm posting'}
            </Button>
          </>
        }
      />
    </div>
  );
}
