import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Label,
  Select,
  Switch,
} from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { fetchAllConversions } from '../../api/catalog';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys } from '../../api/keys';
import {
  isActiveStatus,
  type Category,
  type Product,
  type ProductTracking,
  type Unit,
} from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/StateViews';
import {
  EMPTY_PRODUCTS_SEARCH,
  formatMoney,
  hasExplicitConversion,
  isServiceProduct,
  productTypeLabel,
} from '../../lib/catalog';
import { isValidDecimal } from '../../lib/decimal';
import { ProductForm } from './ProductForm';

interface TrackingFormState {
  inventoryTracking: boolean;
  barcode: string;
  reorderPoint: string;
  purchaseUnitId: string;
  salesUnitId: string;
}

function toFormState(tracking: ProductTracking | undefined): TrackingFormState {
  return {
    inventoryTracking: tracking?.inventoryTracking ?? false,
    barcode: tracking?.barcode ?? '',
    reorderPoint: tracking?.reorderPoint ?? '',
    purchaseUnitId: tracking?.purchaseUnitId ?? '',
    salesUnitId: tracking?.salesUnitId ?? '',
  };
}

export function ProductDetailPage() {
  const { productId } = useParams({ from: '/_authenticated/catalog/products/$productId' });
  const { hasPermission, me } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission([PERMISSION.productView, PERMISSION.productManage]);
  const canManage = hasPermission(PERMISSION.productManage);

  const [editOpen, setEditOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [trackingForm, setTrackingForm] = useState<TrackingFormState | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackingConfirmOpen, setTrackingConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const productQuery = useQuery({
    queryKey: catalogKeys.product(productId),
    queryFn: () => api.get<Product>(`/products/${encodeURIComponent(productId)}`),
    enabled: canView,
  });
  const trackingQuery = useQuery({
    queryKey: catalogKeys.tracking(productId),
    queryFn: () =>
      api.get<ProductTracking>(`/products/${encodeURIComponent(productId)}/tracking`),
    enabled: canView,
  });
  const unitsQuery = useQuery({
    queryKey: catalogKeys.units,
    queryFn: () => api.get<Unit[]>('/units'),
    enabled: canView,
  });
  const categoriesQuery = useQuery({
    queryKey: catalogKeys.categories,
    queryFn: () => api.get<Category[]>('/categories'),
    enabled: canView,
  });

  const units = unitsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const unitIds = units.map((unit) => unit.id).join(',');
  const conversionsQuery = useQuery({
    queryKey: [...catalogKeys.conversions, unitIds],
    queryFn: () => fetchAllConversions(units),
    enabled: units.length > 0,
  });
  const conversions = conversionsQuery.data ?? [];

  const product = productQuery.data;
  const currency =
    product?.currency ??
    me?.organizations.find((item) => item.id === me.activeOrganizationId)?.baseCurrency ??
    '';

  const editMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.patch<Product>(`/products/${encodeURIComponent(productId)}`, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.product(productId) });
      await queryClient.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: 'active' | 'inactive') =>
      api.patch<Product>(`/products/${encodeURIComponent(productId)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.product(productId) });
      await queryClient.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });

  const trackingMutation = useMutation({
    mutationFn: (payload: ProductTracking) =>
      api.patch<ProductTracking>(`/products/${encodeURIComponent(productId)}/tracking`, payload),
    onSuccess: async (data) => {
      queryClient.setQueryData(catalogKeys.tracking(productId), data);
      await queryClient.invalidateQueries({ queryKey: catalogKeys.product(productId) });
    },
  });

  function openTracking() {
    setTrackingError(null);
    setTrackingForm(toFormState(trackingQuery.data));
  }

  async function saveProduct(payload: Record<string, unknown>) {
    setEditError(null);
    setFeedback(null);
    try {
      const saved = await editMutation.mutateAsync(payload);
      setFeedback(`${saved.name} was updated.`);
      setEditOpen(false);
    } catch (error) {
      setEditError(getErrorMessage(error, 'Could not update this product.'));
    }
  }

  async function changeStatus() {
    setFeedback(null);
    if (!product) return;
    try {
      await statusMutation.mutateAsync(
        isActiveStatus(product.status) ? 'inactive' : 'active',
      );
      setFeedback(
        `${product.name} is now ${isActiveStatus(product.status) ? 'inactive' : 'active'}.`,
      );
      setStatusOpen(false);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change product status.'));
      setStatusOpen(false);
    }
  }

  async function saveTracking() {
    if (!trackingForm || !product) return;
    setTrackingError(null);
    if (
      !isValidDecimal(trackingForm.reorderPoint, { allowEmpty: true, maxScale: 6 })
    ) {
      setTrackingError('Reorder point must be a non-negative decimal with up to 6 places.');
      return;
    }
    const missingConversions: string[] = [];
    for (const [label, value] of [
      ['Purchase unit', trackingForm.purchaseUnitId],
      ['Sales unit', trackingForm.salesUnitId],
    ] as const) {
      if (value && !hasExplicitConversion(conversions, value, product.baseUnitId)) {
        const unit = units.find((item) => item.id === value);
        missingConversions.push(`${label} (${unit?.code ?? value})`);
      }
    }
    if (missingConversions.length > 0) {
      setTrackingError(
        `No explicit conversion to the base unit for: ${missingConversions.join(', ')}. Define the conversion in Settings → Units of Measure.`,
      );
      return;
    }
    try {
      const saved = await trackingMutation.mutateAsync({
        inventoryTracking: trackingForm.inventoryTracking,
        barcode: trackingForm.barcode.trim() || null,
        reorderPoint: trackingForm.reorderPoint.trim() || null,
        purchaseUnitId: trackingForm.purchaseUnitId || null,
        salesUnitId: trackingForm.salesUnitId || null,
      });
      setTrackingForm(toFormState(saved));
      setFeedback('Tracking settings saved.');
    } catch (error) {
      setTrackingError(getErrorMessage(error, 'Could not save tracking settings.'));
    }
  }

  if (!canView) {
    return (
      <EmptyState
        title="Access restricted"
        description="You need catalog view permission to see product details."
      />
    );
  }

  if (productQuery.isPending || trackingQuery.isPending || unitsQuery.isPending) {
    return <LoadingState label="Loading product…" />;
  }
  if (productQuery.isError || !product) {
    return (
      <ErrorState
        title="Could not load this product"
        message={getErrorMessage(productQuery.error, 'The product was not found or is unavailable.')}
        onRetry={() => void productQuery.refetch()}
      />
    );
  }

  const isService = isServiceProduct(product.productType);
  const activeUnits = units.filter((unit) => isActiveStatus(unit.status));
  const overrideOptions = activeUnits.filter(
    (unit) =>
      unit.id !== product.baseUnitId &&
      hasExplicitConversion(conversions, unit.id, product.baseUnitId),
  );
  const categoryLabel =
    product.categoryName ?? categories.find((item) => item.id === product.categoryId)?.name ?? '—';
  const baseUnitLabel =
    product.baseUnitName ?? units.find((item) => item.id === product.baseUnitId)?.code ?? '—';

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/catalog/products"
            search={EMPTY_PRODUCTS_SEARCH}
            className="text-xs font-medium text-primary hover:underline"
          >
            ← Back to products
          </Link>
          <h1 className="mt-1">{product.name}</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground">{product.sku}</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={product.status} />
          {canManage ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditError(null);
                  setTrackingError(null);
                  setEditOpen(true);
                }}
              >
                Edit product
              </Button>
              <Button
                variant={isActiveStatus(product.status) ? 'destructive' : 'default'}
                size="sm"
                onClick={() => setStatusOpen(true)}
              >
                {isActiveStatus(product.status) ? 'Deactivate' : 'Reactivate'}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card>
        <CardHeader><CardTitle>Product details</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Product type</dt>
              <dd className="text-sm font-medium">{productTypeLabel(product.productType)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Category</dt>
              <dd className="text-sm font-medium">{categoryLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Base unit</dt>
              <dd className="text-sm font-medium">{baseUnitLabel}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Purchase price</dt>
              <dd className="text-sm font-medium">
                {formatMoney(product.purchasePrice, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Sales price</dt>
              <dd className="text-sm font-medium">{formatMoney(product.salesPrice, currency)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Inventory tracking</dt>
              <dd>
                <Badge variant={product.inventoryTracking ? 'success' : 'secondary'}>
                  {product.inventoryTracking ? 'Tracked' : 'Not tracked'}
                </Badge>
              </dd>
            </div>
            {product.description ? (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-muted-foreground">Description</dt>
                <dd className="text-sm">{product.description}</dd>
              </div>
            ) : null}
          </dl>
        </CardContent>
      </Card>

      <Card className="mt-5">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div>
            <CardTitle>Tracking settings</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Consumed by later inventory and replenishment workflows.
            </p>
          </div>
          {canManage ? (
            <Button size="sm" variant="outline" onClick={openTracking}>
              Edit tracking
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {isService ? (
            <Alert variant="info" title="Services are not stock-managed">
              Inventory tracking, reorder points and unit overrides do not apply to a Service
              product.
            </Alert>
          ) : trackingQuery.isError ? (
            <ErrorState
              message={getErrorMessage(trackingQuery.error, 'Could not load tracking settings.')}
              onRetry={() => void trackingQuery.refetch()}
            />
          ) : (
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs text-muted-foreground">Barcode</dt>
                <dd className="text-sm font-medium">{trackingQuery.data?.barcode || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Reorder point</dt>
                <dd className="text-sm font-medium">{trackingQuery.data?.reorderPoint || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Purchase unit</dt>
                <dd className="text-sm font-medium">
                  {units.find((unit) => unit.id === trackingQuery.data?.purchaseUnitId)?.code ??
                    baseUnitLabel}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Sales unit</dt>
                <dd className="text-sm font-medium">
                  {units.find((unit) => unit.id === trackingQuery.data?.salesUnitId)?.code ??
                    baseUnitLabel}
                </dd>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs text-muted-foreground">Explicit conversions</dt>
                <dd className="text-sm">
                  {conversionsQuery.isPending
                    ? 'Loading conversions…'
                    : `${conversions.length} recorded. Overrides require an explicit conversion to ${baseUnitLabel}.`}
                </dd>
              </div>
            </dl>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit product"
        description="Identity, classification, base unit and default prices."
        className="max-w-3xl"
      >
        <ProductForm
          key={`edit-${product.id}`}
          product={product}
          categories={categories}
          units={units}
          currency={currency}
          submitting={editMutation.isPending}
          apiError={editError}
          onSubmit={saveProduct}
          onCancel={() => setEditOpen(false)}
        />
      </Dialog>

      <Dialog
        open={statusOpen}
        onOpenChange={setStatusOpen}
        title={isActiveStatus(product.status) ? 'Deactivate this product?' : 'Reactivate this product?'}
        description={
          isActiveStatus(product.status)
            ? 'The product cannot be used on new documents. Existing document lines keep their original details.'
            : 'The product can be used on new documents again.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusOpen(false)}>Cancel</Button>
            <Button
              variant={isActiveStatus(product.status) ? 'destructive' : 'default'}
              disabled={statusMutation.isPending}
              onClick={() => void changeStatus()}
            >
              {statusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />

      <Dialog
        open={trackingForm !== null}
        onOpenChange={(open) => {
          if (!open) setTrackingForm(null);
        }}
        title="Tracking settings"
        description="Settings are saved only after the server confirms the change."
        className="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setTrackingForm(null)}>Cancel</Button>
            <Button
              disabled={trackingMutation.isPending}
              onClick={() => {
                if (
                  trackingForm?.inventoryTracking === false &&
                  trackingQuery.data?.inventoryTracking === true
                ) {
                  setTrackingConfirmOpen(true);
                  return;
                }
                void saveTracking();
              }}
            >
              {trackingMutation.isPending ? 'Saving…' : 'Save tracking'}
            </Button>
          </>
        }
      >
        {trackingForm ? (
          <div className="space-y-4">
            {trackingError ? <Alert variant="error">{trackingError}</Alert> : null}
            {conversionsQuery.isError ? (
              <Alert variant="warning" title="Conversions unavailable">
                {getErrorMessage(conversionsQuery.error, 'Could not verify unit conversions.')}
              </Alert>
            ) : null}
            {isService ? (
              <Alert variant="info" title="Service products cannot be tracked">
                Save with tracking off, or change the product type first.
              </Alert>
            ) : null}

            <div className="flex items-center justify-between gap-4 rounded-md border p-3">
              <div>
                <Label htmlFor="tracking-toggle">Inventory tracking</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Enable stock management for this product.
                </p>
              </div>
              <Switch
                aria-label="Inventory tracking"
                checked={trackingForm.inventoryTracking}
                disabled={isService || trackingMutation.isPending}
                onCheckedChange={(checked) =>
                  setTrackingForm({ ...trackingForm, inventoryTracking: checked })
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tracking-barcode">Barcode</Label>
                <Input
                  id="tracking-barcode"
                  value={trackingForm.barcode}
                  disabled={isService || trackingMutation.isPending}
                  placeholder="Optional"
                  onChange={(event) =>
                    setTrackingForm({ ...trackingForm, barcode: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tracking-reorder">Reorder point</Label>
                <Input
                  id="tracking-reorder"
                  inputMode="decimal"
                  value={trackingForm.reorderPoint}
                  disabled={isService || !trackingForm.inventoryTracking || trackingMutation.isPending}
                  placeholder="0.000000"
                  onChange={(event) =>
                    setTrackingForm({ ...trackingForm, reorderPoint: event.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tracking-purchase-unit">Purchase unit override</Label>
                <Select
                  id="tracking-purchase-unit"
                  value={trackingForm.purchaseUnitId}
                  disabled={isService || trackingMutation.isPending}
                  onChange={(event) =>
                    setTrackingForm({ ...trackingForm, purchaseUnitId: event.target.value })
                  }
                >
                  <option value="">Use base unit ({baseUnitLabel})</option>
                  {overrideOptions.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.code} — {unit.name}</option>
                  ))}
                  {trackingForm.purchaseUnitId &&
                  !overrideOptions.some((unit) => unit.id === trackingForm.purchaseUnitId) ? (
                    <option value={trackingForm.purchaseUnitId}>
                      {units.find((unit) => unit.id === trackingForm.purchaseUnitId)?.code ??
                        trackingForm.purchaseUnitId}{' '}
                      — no conversion
                    </option>
                  ) : null}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tracking-sales-unit">Sales unit override</Label>
                <Select
                  id="tracking-sales-unit"
                  value={trackingForm.salesUnitId}
                  disabled={isService || trackingMutation.isPending}
                  onChange={(event) =>
                    setTrackingForm({ ...trackingForm, salesUnitId: event.target.value })
                  }
                >
                  <option value="">Use base unit ({baseUnitLabel})</option>
                  {overrideOptions.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.code} — {unit.name}</option>
                  ))}
                  {trackingForm.salesUnitId &&
                  !overrideOptions.some((unit) => unit.id === trackingForm.salesUnitId) ? (
                    <option value={trackingForm.salesUnitId}>
                      {units.find((unit) => unit.id === trackingForm.salesUnitId)?.code ??
                        trackingForm.salesUnitId}{' '}
                      — no conversion
                    </option>
                  ) : null}
                </Select>
              </div>
            </div>

            {(
              ['purchaseUnitId', 'salesUnitId'] as const
            ).some(
              (key) =>
                trackingForm[key] &&
                !hasExplicitConversion(conversions, trackingForm[key], product.baseUnitId),
            ) ? (
              <Alert variant="warning" title="Missing explicit conversion">
                A selected override has no recorded conversion to {baseUnitLabel}. Define one in
                Settings → Units of Measure, or choose the base unit.
              </Alert>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={trackingConfirmOpen}
        onOpenChange={setTrackingConfirmOpen}
        title="Disable inventory tracking?"
        description="Products with stock history cannot normally be switched to untracked. An approved adjustment is required in later inventory workflows."
        footer={
          <>
            <Button variant="outline" onClick={() => setTrackingConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                setTrackingConfirmOpen(false);
                void saveTracking();
              }}
            >
              Confirm and save
            </Button>
          </>
        }
      />
    </div>
  );
}
