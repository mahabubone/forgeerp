import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { GoodsIssue } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { documentStatusLabel, documentStatusVariant } from '../../lib/procurement';
import { useProcurementLookups } from './lookups';

export function GoodsIssuesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useProcurementLookups();
  const canIssue = hasPermission(PERMISSION.inventoryIssue);
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [purpose, setPurpose] = useState('production');
  const [sourceReference, setSourceReference] = useState('');
  const [error, setError] = useState<string | null>(null);

  const issues = useQuery({
    queryKey: ['procurement', 'goods-issues'],
    queryFn: () => api.get<GoodsIssue[]>('/goods-issues'),
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<GoodsIssue>('/goods-issues', {
        warehouseId,
        issueDate: new Date().toISOString().slice(0, 10),
        purpose,
        sourceType: 'manual',
        sourceReference: sourceReference || undefined,
        lines: [{ productId, quantity }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'goods-issues'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const post = useMutation({
    mutationFn: (id: string) => api.post(`/goods-issues/${id}/post`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'goods-issues'] });
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (issues.isPending || lookups.isLoading) return <LoadingState label="Loading goods issues" />;
  if (issues.error) return <ErrorState message={getErrorMessage(issues.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Goods Issues" description="Issue stock for production or customer purposes." />
      {error && <Alert variant="error">{error}</Alert>}

      {canIssue && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-6">
            <div>
              <Label htmlFor="gi-warehouse">Warehouse</Label>
              <Select id="gi-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="gi-product">Product</Label>
              <Select id="gi-product" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="gi-quantity">Quantity</Label>
              <Input id="gi-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="gi-purpose">Purpose</Label>
              <Select id="gi-purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                <option value="production">Production</option>
                <option value="customer">Customer</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="gi-reference">Source reference</Label>
              <Input id="gi-reference" value={sourceReference} onChange={(e) => setSourceReference(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!warehouseId || !productId || !isPositiveDecimal(quantity) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create issue
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Warehouse</TableHead><TableHead>Purpose</TableHead><TableHead>Source</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {issues.data.map((issue) => (
                <TableRow key={issue.id}>
                  <TableCell className="font-medium">{issue.number}</TableCell>
                  <TableCell>{lookups.warehouses.find((w) => w.id === issue.warehouseId)?.name ?? issue.warehouseId}</TableCell>
                  <TableCell>{issue.purpose}</TableCell>
                  <TableCell>{issue.sourceReference ?? '—'}</TableCell>
                  <TableCell><Badge variant={documentStatusVariant(issue.status)}>{documentStatusLabel(issue.status)}</Badge></TableCell>
                  <TableCell>
                    {canIssue && issue.status === 'DRAFT' && (
                      <Button size="sm" onClick={() => post.mutate(issue.id)}>Post</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
