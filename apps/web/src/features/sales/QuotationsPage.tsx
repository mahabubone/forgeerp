import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Quotation } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { quotationStatusLabel } from '../../lib/sales';
import { useSalesLookups } from './lookups';

export function QuotationsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canCreate = hasPermission(PERMISSION.salesCreate);
  const canApprove = hasPermission(PERMISSION.salesApprove);
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [selected, setSelected] = useState<Quotation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['sales', 'quotations'],
    queryFn: () => api.get<Quotation[]>('/quotations'),
  });
  const detail = useQuery({
    queryKey: ['sales', 'quotation', selected?.id],
    queryFn: () => api.get<Quotation>(`/quotations/${selected!.id}`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<Quotation>('/quotations', {
        customerId,
        warehouseId,
        quotationDate: new Date().toISOString().slice(0, 10),
        lines: [{ productId, quantity, unitId, unitPrice }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setUnitPrice('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['sales', 'quotations'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) =>
      api.post(`/quotations/${id}/${path}`, body),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['sales', 'quotations'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['sales', 'quotation', selected.id] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading quotations" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Quotations" description="Prepare customer offers and convert them to orders." />
      {error && <Alert variant="error">{error}</Alert>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-7">
            <div>
              <Label htmlFor="qt-customer">Customer</Label>
              <Select id="qt-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer</option>
                {lookups.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>{customer.code} — {customer.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="qt-warehouse">Warehouse</Label>
              <Select id="qt-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="qt-product">Product</Label>
              <Select id="qt-product" value={productId} onChange={(e) => {
                setProductId(e.target.value);
                const product = lookups.products.find((item) => item.id === e.target.value);
                if (product) setUnitId(product.baseUnitId);
              }}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="qt-unit">Unit</Label>
              <Select id="qt-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Unit</option>
                {lookups.units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="qt-quantity">Quantity</Label>
              <Input id="qt-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="qt-price">Unit price</Label>
              <Input id="qt-price" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!customerId || !warehouseId || !productId || !unitId || !isPositiveDecimal(quantity) || !isPositiveDecimal(unitPrice) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create quotation
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.data.map((quotation) => (
                <TableRow key={quotation.id} className="cursor-pointer" onClick={() => setSelected(quotation)}>
                  <TableCell className="font-medium">{quotation.number}</TableCell>
                  <TableCell>{lookups.customers.find((c) => c.id === quotation.customerId)?.name ?? quotation.customerId}</TableCell>
                  <TableCell>{new Date(quotation.quotationDate).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant={quotation.status === 'CONVERTED' ? 'success' : quotation.status === 'DRAFT' ? 'outline' : 'info'}>{quotationStatusLabel(quotation.status)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selected && detail.data && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Quotation</div>
                <div className="text-lg font-semibold">{detail.data.number}</div>
              </div>
              <Badge variant={detail.data.status === 'CONVERTED' ? 'success' : 'info'}>{quotationStatusLabel(detail.data.status)}</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Quantity</TableHead><TableHead>Unit price</TableHead><TableHead>Total</TableHead></TableRow></TableHeader>
              <TableBody>
                {(detail.data.lines ?? []).map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}</TableCell>
                    <TableCell>{line.quantity}</TableCell>
                    <TableCell>{line.unitPrice}</TableCell>
                    <TableCell>{line.lineTotal}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex flex-wrap gap-2">
              {canCreate && detail.data.status === 'DRAFT' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'submit' })}>Submit</Button>
              )}
              {canApprove && detail.data.status === 'SUBMITTED' && (
                <>
                  <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'approve' })}>Approve</Button>
                  <Button variant="destructive" onClick={() => {
                    const reason = window.prompt('Rejection reason');
                    if (reason) action.mutate({ id: detail.data!.id, path: 'reject', body: { reason } });
                  }}>Reject</Button>
                </>
              )}
              {canCreate && detail.data.status === 'APPROVED' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'convert' })}>Convert to order</Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}