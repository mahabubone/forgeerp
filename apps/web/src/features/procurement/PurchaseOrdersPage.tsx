import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { PurchaseOrder } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import {
  documentStatusLabel,
  documentStatusVariant,
  purchaseLineTotal,
  remainingOf,
} from '../../lib/procurement';
import { useProcurementLookups } from './lookups';

export function PurchaseOrdersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useProcurementLookups();
  const canCreate = hasPermission(PERMISSION.procurementCreate);
  const canApprove = hasPermission(PERMISSION.procurementApprove);
  const canManage = hasPermission(PERMISSION.procurementManage);
  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const creatingRef = useRef(false);
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['procurement', 'purchase-orders'],
    queryFn: () => api.get<PurchaseOrder[]>('/purchase-orders'),
  });
  const detail = useQuery({
    queryKey: ['procurement', 'purchase-order', selected?.id],
    queryFn: () => api.get<PurchaseOrder>(`/purchase-orders/${selected!.id}`),
    enabled: selected !== null,
  });
  const receipts = useQuery({
    queryKey: ['procurement', 'po-receipts', selected?.id],
    queryFn: () => api.get<Array<{ id: string; number: string; status: string }>>(`/purchase-orders/${selected!.id}/receipts`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<PurchaseOrder>('/purchase-orders', {
        supplierId,
        warehouseId,
        orderDate: new Date().toISOString().slice(0, 10),
        lines: [{ productId, quantity, unitId, unitPrice }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setUnitPrice('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
    onSettled: () => {
      creatingRef.current = false;
    },
  });

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) =>
      api.post(`/purchase-orders/${id}/${path}`, body),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-order', selected.id] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading purchase orders" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Orders" description="Order materials and track received and remaining quantities." />
      {error && <Alert variant="error">{error}</Alert>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-7">
            <div>
              <Label htmlFor="po-supplier">Supplier</Label>
              <Select id="po-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Select supplier</option>
                {lookups.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>{supplier.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="po-warehouse">Warehouse</Label>
              <Select id="po-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="po-product">Product</Label>
              <Select id="po-product" value={productId} onChange={(e) => {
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
              <Label htmlFor="po-unit">Unit</Label>
              <Select id="po-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Unit</option>
                {lookups.units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="po-quantity">Quantity</Label>
              <Input id="po-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="po-price">Unit price</Label>
              <Input id="po-price" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!supplierId || !warehouseId || !productId || !unitId || !isPositiveDecimal(quantity) || !isPositiveDecimal(unitPrice) || create.isPending}
                onClick={() => {
                  if (creatingRef.current) return;
                  creatingRef.current = true;
                  create.mutate();
                }}
              >
                Create order
              </Button>
            </div>
            {isPositiveDecimal(quantity) && isPositiveDecimal(unitPrice) && (
              <div className="text-sm text-muted-foreground md:col-span-7">
                Line total: {purchaseLineTotal(quantity, unitPrice)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Number</TableHead><TableHead>Supplier</TableHead><TableHead>Status</TableHead><TableHead>Order date</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {list.data.map((order) => (
                <TableRow key={order.id} className="cursor-pointer" onClick={() => setSelected(order)}>
                  <TableCell className="font-medium">{order.number}</TableCell>
                  <TableCell>{lookups.suppliers.find((s) => s.id === order.supplierId)?.name ?? order.supplierId}</TableCell>
                  <TableCell><Badge variant={documentStatusVariant(order.status)}>{documentStatusLabel(order.status)}</Badge></TableCell>
                  <TableCell>{new Date(order.orderDate).toLocaleDateString()}</TableCell>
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
                <div className="text-sm text-muted-foreground">Purchase order</div>
                <div className="text-lg font-semibold">{detail.data.number}</div>
              </div>
              <Badge variant={documentStatusVariant(detail.data.status)}>{documentStatusLabel(detail.data.status)}</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Ordered</TableHead><TableHead>Received</TableHead><TableHead>Rejected</TableHead><TableHead>Remaining</TableHead><TableHead>Unit price</TableHead></TableRow></TableHeader>
              <TableBody>
                {(detail.data.lines ?? []).map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}</TableCell>
                    <TableCell>{line.quantity}</TableCell>
                    <TableCell>{line.receivedQuantity}</TableCell>
                    <TableCell>{line.rejectedQuantity}</TableCell>
                    <TableCell>{remainingOf(line.quantity, line.receivedQuantity)}</TableCell>
                    <TableCell>{line.unitPrice}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {(receipts.data ?? []).length > 0 && (
              <div className="text-sm text-muted-foreground">
                Linked receipts: {(receipts.data ?? []).map((receipt) => receipt.number).join(', ')}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {canCreate && ['DRAFT'].includes(detail.data.status) && (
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
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'mark-sent' })}>Mark sent</Button>
              )}
              {canManage && detail.data.status === 'RECEIVED' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'close' })}>Close</Button>
              )}
              {canManage && ['DRAFT', 'SUBMITTED'].includes(detail.data.status) && (
                <Button variant="destructive" onClick={() => {
                  if (window.confirm('Cancel this purchase order?')) {
                    action.mutate({ id: detail.data!.id, path: 'cancel' });
                  }
                }}>Cancel</Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
