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
  Textarea,
} from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys, inventoryKeys } from '../../api/keys';
import type {
  Product,
  Reservation,
  StockBalance,
  Warehouse,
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
import { isPositiveDecimal } from '../../lib/decimal';
import {
  availableQuantity,
  canReleaseReservation,
  filterReservations,
  inventoryQueryString,
  quantityExceedsAvailable,
  reservationStatusLabel,
} from '../../lib/inventory';

interface Filters {
  productId: string;
  warehouseId: string;
  status: string;
  sourceReference: string;
}

const EMPTY_FILTERS: Filters = {
  productId: '',
  warehouseId: '',
  status: '',
  sourceReference: '',
};

interface ReserveFormState {
  productId: string;
  warehouseId: string;
  quantity: string;
  sourceType: string;
  sourceReference: string;
  requestId: string;
}

export function ReservationsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(PERMISSION.inventoryView);
  const canIssue = hasPermission(PERMISSION.inventoryIssue);
  const canViewProducts = hasPermission([PERMISSION.productView, PERMISSION.productManage]);

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [reserveForm, setReserveForm] = useState<ReserveFormState | null>(null);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<Reservation | null>(null);
  const [releaseReason, setReleaseReason] = useState('');
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const params = inventoryQueryString(filters);
  const reservationsQuery = useQuery({
    queryKey: inventoryKeys.reservations(params),
    queryFn: () => api.get<Reservation[]>(`/reservations${params ? `?${params}` : ''}`),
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

  const formParams = inventoryQueryString({
    productId: reserveForm?.productId,
    warehouseId: reserveForm?.warehouseId,
  });
  const stockQuery = useQuery({
    queryKey: inventoryKeys.stock(formParams),
    queryFn: () => api.get<StockBalance[]>(`/stock${formParams ? `?${formParams}` : ''}`),
    enabled: reserveForm !== null && Boolean(reserveForm.productId && reserveForm.warehouseId),
  });

  const reserveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<Reservation>('/reservations', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['stock'] });
    },
  });

  const releaseMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post<Reservation>(`/reservations/${encodeURIComponent(id)}/release`, { reason }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reservations'] });
      await queryClient.invalidateQueries({ queryKey: ['stock'] });
    },
  });

  const reservations = reservationsQuery.data ?? [];
  const visible = filterReservations(reservations, filters);
  const warehouses = warehousesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const balances = stockQuery.data ?? [];
  const selectedBalance = balances.find(
    (balance) =>
      balance.productId === reserveForm?.productId &&
      balance.warehouseId === reserveForm?.warehouseId,
  );
  const availableForForm =
    selectedBalance?.available ?? availableQuantity(selectedBalance?.onHand ?? '0', selectedBalance?.reserved ?? '0');

  const productName = (id: string) => products.find((product) => product.id === id)?.name ?? id;
  const warehouseName = (id: string) => warehouses.find((warehouse) => warehouse.id === id)?.name ?? id;

  function openReserve() {
    setReserveError(null);
    setFeedback(null);
    setReserveForm({
      productId: filters.productId,
      warehouseId: filters.warehouseId,
      quantity: '',
      sourceType: 'manual',
      sourceReference: '',
      requestId: '',
    });
  }

  async function submitReserve() {
    if (!reserveForm) return;
    setReserveError(null);
    if (!reserveForm.productId || !reserveForm.warehouseId) {
      setReserveError('Choose a product and warehouse.');
      return;
    }
    if (!isPositiveDecimal(reserveForm.quantity, { maxScale: 6 })) {
      setReserveError('Quantity must be a positive decimal with up to 6 places.');
      return;
    }
    if (!reserveForm.sourceType.trim()) {
      setReserveError('A source type is required.');
      return;
    }
    if (quantityExceedsAvailable(reserveForm.quantity, availableForForm)) {
      setReserveError(
        `Insufficient available stock. Available: ${availableForForm}. On-hand is unchanged by reservations.`,
      );
      return;
    }
    try {
      const reservation = await reserveMutation.mutateAsync({
        productId: reserveForm.productId,
        warehouseId: reserveForm.warehouseId,
        quantity: reserveForm.quantity.trim(),
        sourceType: reserveForm.sourceType.trim(),
        ...(reserveForm.sourceReference.trim()
          ? { sourceReference: reserveForm.sourceReference.trim() }
          : {}),
        ...(reserveForm.requestId.trim() ? { requestId: reserveForm.requestId.trim() } : {}),
      });
      setFeedback(`Reservation ${reservation.id} created. Reserved quantity increased; on-hand unchanged.`);
      setReserveForm(null);
    } catch (error) {
      setReserveError(getErrorMessage(error, 'Could not create this reservation.'));
    }
  }

  async function submitRelease() {
    if (!releaseTarget) return;
    setReleaseError(null);
    if (!releaseReason.trim()) {
      setReleaseError('A release reason is required.');
      return;
    }
    try {
      const released = await releaseMutation.mutateAsync({
        id: releaseTarget.id,
        reason: releaseReason.trim(),
      });
      setFeedback(`Reservation ${released.id} released. Available stock restored.`);
      setReleaseTarget(null);
      setReleaseReason('');
    } catch (error) {
      setReleaseError(getErrorMessage(error, 'Could not release this reservation.'));
      setReleaseTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Reservations" description="Stock claimed against a source." />
        <EmptyState title="Access restricted" description="You need inventory view permission to see reservations." />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Reservations"
        description="Reservations change reserved and available quantities, never on-hand."
        actions={canIssue ? <Button size="sm" onClick={openReserve}>Reserve stock</Button> : null}
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 py-3">
          <div className="w-48 space-y-1">
            <Label htmlFor="reservation-product" className="sr-only">Filter by product</Label>
            <Select
              id="reservation-product"
              value={filters.productId}
              onChange={(event) => setFilters({ ...filters, productId: event.target.value })}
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
            <Label htmlFor="reservation-warehouse" className="sr-only">Filter by warehouse</Label>
            <Select
              id="reservation-warehouse"
              value={filters.warehouseId}
              onChange={(event) => setFilters({ ...filters, warehouseId: event.target.value })}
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
          <div className="w-36 space-y-1">
            <Label htmlFor="reservation-status" className="sr-only">Filter by status</Label>
            <Select
              id="reservation-status"
              value={filters.status}
              onChange={(event) => setFilters({ ...filters, status: event.target.value })}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="released">Released</option>
              <option value="fulfilled">Fulfilled</option>
            </Select>
          </div>
          <div className="w-48 space-y-1">
            <Label htmlFor="reservation-source" className="sr-only">Filter by source reference</Label>
            <Input
              id="reservation-source"
              placeholder="Source reference"
              value={filters.sourceReference}
              onChange={(event) => setFilters({ ...filters, sourceReference: event.target.value })}
            />
          </div>
          {Object.values(filters).some(Boolean) ? (
            <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {reservationsQuery.isPending ? <LoadingState label="Loading reservations…" /> : null}
      {reservationsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(reservationsQuery.error, 'Could not load reservations.')}
          onRetry={() => void reservationsQuery.refetch()}
        />
      ) : null}
      {reservationsQuery.isSuccess && reservations.length === 0 ? (
        <EmptyState
          title="No reservations yet"
          description="Reserve available stock against a source when demand needs to claim inventory."
          action={canIssue ? <Button onClick={openReserve}>Reserve stock</Button> : undefined}
        />
      ) : null}
      {reservations.length > 0 && visible.length === 0 ? (
        <NoResultsState onClear={() => setFilters(EMPTY_FILTERS)} />
      ) : null}

      {visible.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Request ID</TableHead>
                  <TableHead>Released / reason</TableHead>
                  {canIssue ? <TableHead className="text-right">Action</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((reservation) => (
                  <TableRow key={reservation.id}>
                    <TableCell>{productName(reservation.productId)}</TableCell>
                    <TableCell>{warehouseName(reservation.warehouseId)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{reservation.quantity}</TableCell>
                    <TableCell>
                      <Badge variant={canReleaseReservation(reservation.status) ? 'info' : 'secondary'}>
                        {reservationStatusLabel(reservation.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {[reservation.sourceType, reservation.sourceReference].filter(Boolean).join(': ') || '—'}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{reservation.requestId || '—'}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {reservation.releaseReason
                        ? `${reservation.releasedAt ?? ''} ${reservation.releaseReason}`.trim()
                        : '—'}
                    </TableCell>
                    {canIssue ? (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!canReleaseReservation(reservation.status) || releaseMutation.isPending}
                          onClick={() => {
                            setReleaseError(null);
                            setReleaseReason('');
                            setReleaseTarget(reservation);
                          }}
                        >
                          Release
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={reserveForm !== null}
        onOpenChange={(open) => {
          if (!open) setReserveForm(null);
        }}
        title="Reserve stock"
        description="Reserved stock is not shipped or consumed; it only reduces available quantity."
        className="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setReserveForm(null)}>Cancel</Button>
            <Button disabled={reserveMutation.isPending} onClick={() => void submitReserve()}>
              {reserveMutation.isPending ? 'Reserving…' : 'Reserve stock'}
            </Button>
          </>
        }
      >
        {reserveForm ? (
          <div className="space-y-4">
            {reserveError ? <Alert variant="error">{reserveError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reserve-product">Product</Label>
                <Select
                  id="reserve-product"
                  value={reserveForm.productId}
                  onChange={(event) =>
                    setReserveForm({ ...reserveForm, productId: event.target.value })
                  }
                >
                  <option value="">Select product</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.sku} — {product.name}
                    </option>
                  ))}
                  {reserveForm.productId && !products.some((p) => p.id === reserveForm.productId) ? (
                    <option value={reserveForm.productId}>{productName(reserveForm.productId)}</option>
                  ) : null}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reserve-warehouse">Warehouse</Label>
                <Select
                  id="reserve-warehouse"
                  value={reserveForm.warehouseId}
                  onChange={(event) =>
                    setReserveForm({ ...reserveForm, warehouseId: event.target.value })
                  }
                >
                  <option value="">Select warehouse</option>
                  {warehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>
                  ))}
                  {reserveForm.warehouseId && !warehouses.some((w) => w.id === reserveForm.warehouseId) ? (
                    <option value={reserveForm.warehouseId}>{warehouseName(reserveForm.warehouseId)}</option>
                  ) : null}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reserve-quantity">Quantity</Label>
                <Input
                  id="reserve-quantity"
                  inputMode="decimal"
                  value={reserveForm.quantity}
                  placeholder="0.000000"
                  onChange={(event) => setReserveForm({ ...reserveForm, quantity: event.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  {stockQuery.isPending
                    ? 'Checking available stock…'
                    : `Available: ${availableForForm}`}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reserve-source-type">Source type</Label>
                <Input
                  id="reserve-source-type"
                  value={reserveForm.sourceType}
                  onChange={(event) =>
                    setReserveForm({ ...reserveForm, sourceType: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reserve-source-reference">Source reference</Label>
                <Input
                  id="reserve-source-reference"
                  value={reserveForm.sourceReference}
                  placeholder="Optional"
                  onChange={(event) =>
                    setReserveForm({ ...reserveForm, sourceReference: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reserve-request-id">Request ID</Label>
                <Input
                  id="reserve-request-id"
                  value={reserveForm.requestId}
                  placeholder="Optional idempotency key"
                  onChange={(event) =>
                    setReserveForm({ ...reserveForm, requestId: event.target.value })
                  }
                />
              </div>
            </div>
            {stockQuery.isError ? (
              <Alert variant="warning" title="Available stock unavailable">
                {getErrorMessage(stockQuery.error, 'Availability could not be verified; the server will validate the reservation.')}
              </Alert>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={releaseTarget !== null}
        onOpenChange={(open) => {
          if (!open) setReleaseTarget(null);
        }}
        title="Release this reservation?"
        description="Releasing restores available quantity exactly once. On-hand does not change."
        footer={
          <>
            <Button variant="outline" onClick={() => setReleaseTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={releaseMutation.isPending}
              onClick={() => void submitRelease()}
            >
              {releaseMutation.isPending ? 'Releasing…' : 'Confirm release'}
            </Button>
          </>
        }
      >
        {releaseError ? <Alert variant="error">{releaseError}</Alert> : null}
        <div className="space-y-1.5">
          <Label htmlFor="release-reason">Release reason</Label>
          <Textarea
            id="release-reason"
            value={releaseReason}
            placeholder="Explain why this reservation is being released"
            onChange={(event) => setReleaseReason(event.target.value)}
          />
        </div>
      </Dialog>
    </div>
  );
}
