import { Alert, Button, Input, Label, Select, Textarea } from '@forgerp/ui';
import { useState } from 'react';
import type { Category, Product, Unit } from '../../api/types';
import { isActiveStatus } from '../../api/types';
import { isValidDecimal } from '../../lib/decimal';
import { normalizeProductType, PRODUCT_TYPES } from '../../lib/catalog';

interface ProductFormState {
  sku: string;
  name: string;
  description: string;
  productType: string;
  categoryId: string;
  baseUnitId: string;
  purchasePrice: string;
  salesPrice: string;
}

export interface ProductFormProps {
  product?: Product | null;
  categories: readonly Category[];
  units: readonly Unit[];
  currency: string;
  submitting: boolean;
  apiError?: string | null;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}

function initialState(product: Product | null | undefined): ProductFormState {
  return {
    sku: product?.sku ?? '',
    name: product?.name ?? '',
    description: product?.description ?? '',
    productType: normalizeProductType(product?.productType) || 'raw_material',
    categoryId: product?.categoryId ?? '',
    baseUnitId: product?.baseUnitId ?? '',
    purchasePrice: product?.purchasePrice ?? '',
    salesPrice: product?.salesPrice ?? '',
  };
}

export function ProductForm({
  product,
  categories,
  units,
  currency,
  submitting,
  apiError,
  onSubmit,
  onCancel,
}: ProductFormProps) {
  const [state, setState] = useState<ProductFormState>(() => initialState(product));
  const [validationError, setValidationError] = useState<string | null>(null);

  const isCreate = !product;
  const activeUnits = units.filter((unit) => isActiveStatus(unit.status));
  const activeCategories = categories.filter((category) => isActiveStatus(category.status));

  function update<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) {
    setState((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    setValidationError(null);
    const sku = state.sku.trim().toUpperCase();
    const name = state.name.trim();
    if (isCreate && !sku) {
      setValidationError('SKU is required.');
      return;
    }
    if (!name) {
      setValidationError('Name is required.');
      return;
    }
    if (!state.baseUnitId) {
      setValidationError('Choose an active base unit of measure.');
      return;
    }
    for (const [label, value] of [
      ['Purchase price', state.purchasePrice],
      ['Sales price', state.salesPrice],
    ] as const) {
      if (!isValidDecimal(value, { allowEmpty: true, maxScale: 6 })) {
        setValidationError(`${label} must be a non-negative decimal with up to 6 places.`);
        return;
      }
    }
    const payload: Record<string, unknown> = {
      ...(isCreate ? { sku } : {}),
      name,
      description: state.description.trim(),
      productType: state.productType,
      categoryId: state.categoryId || null,
      baseUnitId: state.baseUnitId,
    };
    const purchasePrice = state.purchasePrice.trim();
    const salesPrice = state.salesPrice.trim();
    if (purchasePrice) payload.purchasePrice = purchasePrice;
    if (salesPrice) payload.salesPrice = salesPrice;
    await onSubmit(payload);
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="space-y-5"
    >
      {validationError ? <Alert variant="error">{validationError}</Alert> : null}
      {apiError ? <Alert variant="error">{apiError}</Alert> : null}

      <fieldset disabled={submitting} className="space-y-4">
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Identity
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="product-sku">SKU</Label>
              <Input
                id="product-sku"
                value={state.sku}
                disabled={!isCreate || submitting}
                placeholder="DESK-001"
                onChange={(event) => update('sku', event.target.value.toUpperCase())}
              />
              {!isCreate ? (
                <p className="text-xs text-muted-foreground">SKU is fixed after creation.</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                value={state.name}
                onChange={(event) => update('name', event.target.value)}
              />
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              value={state.description}
              placeholder="Optional"
              onChange={(event) => update('description', event.target.value)}
            />
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Classification
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="product-type">Product type</Label>
              <Select
                id="product-type"
                value={state.productType}
                onChange={(event) => update('productType', event.target.value)}
              >
                {PRODUCT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-category">Category</Label>
              <Select
                id="product-category"
                value={state.categoryId}
                onChange={(event) => update('categoryId', event.target.value)}
              >
                <option value="">No category</option>
                {activeCategories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
                {product?.categoryId &&
                !activeCategories.some((category) => category.id === product.categoryId) ? (
                  <option value={product.categoryId}>
                    {categories.find((category) => category.id === product.categoryId)?.name ??
                      'Current category (inactive)'}{' '}
                    (inactive)
                  </option>
                ) : null}
              </Select>
            </div>
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Unit and pricing
          </h3>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="product-base-unit">Base unit</Label>
              <Select
                id="product-base-unit"
                value={state.baseUnitId}
                onChange={(event) => update('baseUnitId', event.target.value)}
              >
                <option value="">Select unit</option>
                {activeUnits.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code} — {unit.name}</option>
                ))}
                {product &&
                !activeUnits.some((unit) => unit.id === product.baseUnitId) ? (
                  <option value={product.baseUnitId}>
                    {units.find((unit) => unit.id === product.baseUnitId)?.code ?? 'Current unit'}{' '}
                    (inactive)
                  </option>
                ) : null}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-purchase-price">Purchase price</Label>
              <Input
                id="product-purchase-price"
                inputMode="decimal"
                value={state.purchasePrice}
                placeholder="0.00"
                onChange={(event) => update('purchasePrice', event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-sales-price">Sales price</Label>
              <Input
                id="product-sales-price"
                inputMode="decimal"
                value={state.salesPrice}
                placeholder="0.00"
                onChange={(event) => update('salesPrice', event.target.value)}
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Prices are optional defaults in {currency || 'the organization currency'} and are sent
            as exact decimal strings.
          </p>
        </section>
      </fieldset>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="outline" onClick={onCancel} disabled={submitting}>Cancel</Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : isCreate ? 'Create product' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
