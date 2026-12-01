import {
  Alert,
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
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys } from '../../api/keys';
import {
  isActiveStatus,
  statusLabel,
  type Category,
  type Product,
  type Unit,
} from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  PageHeader,
  StatusBadge,
} from '../../components/StateViews';
import {
  EMPTY_PRODUCTS_SEARCH,
  filterProducts,
  formatMoney,
  hasActiveFilter,
  productTypeLabel,
  PRODUCT_TYPES,
  productsSearchFromParams,
  type ProductsSearch,
} from '../../lib/catalog';
import { ProductForm } from './ProductForm';

export function validateProductsSearch(search: Record<string, unknown>): ProductsSearch {
  return productsSearchFromParams(search);
}

export function ProductsPage() {
  const { hasPermission, me } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const search = useSearch({ from: '/_authenticated/catalog/products' });
  const canView = hasPermission([PERMISSION.productView, PERMISSION.productManage]);
  const canManage = hasPermission(PERMISSION.productManage);

  const [formTarget, setFormTarget] = useState<Product | 'new' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Product | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: catalogKeys.products,
    queryFn: () => api.get<Product[]>('/products'),
    enabled: canView,
  });
  const categoriesQuery = useQuery({
    queryKey: catalogKeys.categories,
    queryFn: () => api.get<Category[]>('/categories'),
    enabled: canView,
  });
  const unitsQuery = useQuery({
    queryKey: catalogKeys.units,
    queryFn: () => api.get<Unit[]>('/units'),
    enabled: canView,
  });

  const products = productsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const units = unitsQuery.data ?? [];
  const currency = me?.organizations.find((item) => item.id === me.activeOrganizationId)
    ?.baseCurrency;

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | null;
      payload: Record<string, unknown>;
    }) =>
      id
        ? api.patch<Product>(`/products/${encodeURIComponent(id)}`, payload)
        : api.post<Product>('/products', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Product>(`/products/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.products });
    },
  });

  const visible = filterProducts(products, search, categories);
  const categoryName = (id: string | null) =>
    categories.find((category) => category.id === id)?.name ?? '—';
  const unitCode = (id: string | null) => units.find((unit) => unit.id === id)?.code ?? '—';

  function updateSearch(key: keyof ProductsSearch, value: string) {
    void navigate({
      to: '/catalog/products',
      search: { ...search, [key]: value },
      replace: true,
    });
  }

  function clearSearch() {
    void navigate({
      to: '/catalog/products',
      search: EMPTY_PRODUCTS_SEARCH,
      replace: true,
    });
  }

  async function saveProduct(payload: Record<string, unknown>) {
    if (formTarget === null) return;
    setFormError(null);
    setFeedback(null);
    const id = formTarget === 'new' ? null : formTarget.id;
    try {
      const saved = await saveMutation.mutateAsync({ id, payload });
      setFeedback(`${saved.name} was ${id ? 'updated' : 'created'}.`);
      setFormTarget(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save this product.'));
    }
  }

  async function changeStatus() {
    if (!statusTarget) return;
    setFeedback(null);
    try {
      const updated = await statusMutation.mutateAsync({
        id: statusTarget.id,
        status: isActiveStatus(statusTarget.status) ? 'inactive' : 'active',
      });
      setFeedback(`${updated.name} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setStatusTarget(null);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change product status.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Products" description="The organization's product catalog." />
        <EmptyState
          title="Access restricted"
          description="You need catalog view permission to see products."
        />
      </div>
    );
  }

  const referencesQueryPending =
    productsQuery.isPending || categoriesQuery.isPending || unitsQuery.isPending;
  const referencesQueryError = productsQuery.isError || categoriesQuery.isError || unitsQuery.isError;

  return (
    <div>
      <PageHeader
        title="Products"
        description="Search and maintain raw materials, goods, consumables and services."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setFormError(null);
                setFormTarget('new');
              }}
            >
              New product
            </Button>
          ) : null
        }
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-end gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="product-search" className="sr-only">Search products</Label>
            <Input
              id="product-search"
              placeholder="Search SKU, name or description"
              value={search.q}
              onChange={(event) => updateSearch('q', event.target.value)}
            />
          </div>
          <div className="w-44 space-y-1">
            <Label htmlFor="product-type-filter" className="sr-only">Filter by type</Label>
            <Select
              id="product-type-filter"
              value={search.type}
              onChange={(event) => updateSearch('type', event.target.value)}
            >
              <option value="">All types</option>
              {PRODUCT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </Select>
          </div>
          <div className="w-44 space-y-1">
            <Label htmlFor="product-category-filter" className="sr-only">Filter by category</Label>
            <Select
              id="product-category-filter"
              value={search.category}
              onChange={(event) => updateSearch('category', event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </Select>
          </div>
          <div className="w-36 space-y-1">
            <Label htmlFor="product-status-filter" className="sr-only">Filter by status</Label>
            <Select
              id="product-status-filter"
              value={search.status}
              onChange={(event) => updateSearch('status', event.target.value)}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          {hasActiveFilter(search) ? (
            <Button variant="ghost" size="sm" onClick={clearSearch}>Clear filters</Button>
          ) : null}
        </CardContent>
      </Card>

      {referencesQueryPending ? <LoadingState label="Loading catalog…" /> : null}
      {referencesQueryError ? (
        <ErrorState
          message="Could not load the catalog or its units and categories."
          onRetry={() => {
            void productsQuery.refetch();
            void categoriesQuery.refetch();
            void unitsQuery.refetch();
          }}
        />
      ) : null}
      {productsQuery.isSuccess && products.length === 0 ? (
        <EmptyState
          title="No products yet"
          description="Define at least one active unit of measure, then create your first product."
          action={
            canManage ? (
              <Button onClick={() => setFormTarget('new')}>New product</Button>
            ) : undefined
          }
        />
      ) : null}
      {products.length > 0 && visible.length === 0 ? <NoResultsState onClear={clearSearch} /> : null}

      {visible.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Base unit</TableHead>
                  <TableHead>Purchase</TableHead>
                  <TableHead>Sales</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                    <TableCell>
                      <Link
                        to="/catalog/products/$productId"
                        params={{ productId: product.id }}
                        className="font-medium text-primary hover:underline"
                      >
                        {product.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">{productTypeLabel(product.productType)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {categoryName(product.categoryId)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{unitCode(product.baseUnitId)}</TableCell>
                    <TableCell className="text-xs">{formatMoney(product.purchasePrice, product.currency)}</TableCell>
                    <TableCell className="text-xs">{formatMoney(product.salesPrice, product.currency)}</TableCell>
                    <TableCell><StatusBadge status={product.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setFormTarget(product)}>
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(product.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setStatusTarget(product)}
                          >
                            {isActiveStatus(product.status) ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
          <CardContent className="border-t py-2 text-xs text-muted-foreground">
            Showing {visible.length} of {products.length} products
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={formTarget !== null}
        onOpenChange={(open) => {
          if (!open) setFormTarget(null);
        }}
        title={formTarget === 'new' ? 'New product' : 'Edit product'}
        description="Identity, classification, base unit and default prices."
        className="max-w-3xl"
      >
        {formTarget ? (
          <ProductForm
            key={formTarget === 'new' ? 'new' : formTarget.id}
            product={formTarget === 'new' ? null : formTarget}
            categories={categories}
            units={units}
            currency={currency ?? ''}
            submitting={saveMutation.isPending}
            apiError={formError}
            onSubmit={saveProduct}
            onCancel={() => setFormTarget(null)}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this product?' : 'Reactivate this product?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'The product cannot be used on new documents. Historical document lines keep their original details.'
            : 'The product can be used on new documents again.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusTarget(null)}>Cancel</Button>
            <Button
              variant={statusTarget && isActiveStatus(statusTarget.status) ? 'destructive' : 'default'}
              disabled={statusMutation.isPending}
              onClick={() => void changeStatus()}
            >
              {statusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />
    </div>
  );
}
