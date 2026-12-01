import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Delivery, SalesOrder } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { salesOrderStatusLabel } from '../../lib/sales';
import { ActivityPanel } from '../reporting/ActivityPanel';
import { PrintButton } from '../print/PrintButton';
import { useSalesLookups } from './lookups';

export function SalesOrdersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canCreate = hasPermission(PERMISSION.salesCreate);
  const canApprove = hasPermission(PERMISSION.salesApprove);
  const canDeliver = hasPermission(PERMISSION.inventoryIssue);
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [selected, setSelected] = useState<SalesOrder | null>(null);
  const [deliveryLineId, setDeliveryLineId] = useState('');
  const [deliveryQuantity, setDeliveryQuantity] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['sales', 'orders'],
    queryFn: () => api.get<SalesOrder[]>('/sales-orders'),
  });
  const detail = useQuery({
    queryKey: ['sales', 'order', selected?.id],
    queryFn: () => api.get<SalesOrder>(`/sales-orders/${selected!.id}`),
    enabled: selected !== null,
  });
  const deliveries = useQuery({
    queryKey: ['sales', 'order-deliveries', selected?.id],
    queryFn: () => api.get<Delivery[]>(`/sales-orders/${selected!.id}/deliveries`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<SalesOrder>('/sales-orders', {
        customerId,
        warehouseId,
        orderDate: new Date().toISOString().slice(0, 10),
        lines: [{ productId, quantity, unitId, unitPrice }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setUnitPrice('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) =>
      api.post(`/sales-orders/${id}/${path}`, body),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['sales', 'orders'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['sales', 'order', selected.id] });
        await queryClient.invalidateQueries({ queryKey: ['inventory'] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const createDelivery = useMutation({
    mutationFn: () =>
      api.post<Delivery>('/deliveries', {
        salesOrderId: selected!.id,
        warehouseId: selected!.warehouseId,
        deliveryDate: new Date().toISOString().slice(0, 10),
        lines: [{ salesOrderLineId: deliveryLineId, quantity: deliveryQuantity }],
      }),
    onSuccess: async () => {
      setDeliveryQuantity('');
      await queryClient.invalidateQueries({ queryKey: ['sales', 'order-deliveries', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['sales', 'order', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const postDelivery = useMutation({
    mutationFn: (id: string) => api.post(`/deliveries/${id}/post`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sales', 'order-deliveries', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['sales', 'order', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading sales orders" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Sales Orders" description="Confirm demand, reserve stock, and fulfill deliveries." />
      {error && <Alert variant="error">{error}</Alert>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-7">
            <div>
              <Label htmlFor="so-customer">Customer</Label>
              <Select id="so-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer</option>
                {lookups.customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>{customer.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="so-warehouse">Warehouse</Label>
              <Select id="so-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="so-product">Product</Label>
              <Select id="so-product" value={productId} onChange={(e) => {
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
              <Label htmlFor="so-unit">Unit</Label>
              <Select id="so-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Unit</option>
                {lookups.units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="so-quantity">Quantity</Label>
              <Input id="so-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="so-price">Unit price</Label>
              <Input id="so-price" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!customerId || !warehouseId || !productId || !unitId || !isPositiveDecimal(quantity) || !isPositiveDecimal(unitPrice) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create order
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
              {list.data.map((order) => (
                <TableRow key={order.id} className="cursor-pointer" onClick={() => {
                  setSelected(order);
                  setDeliveryLineId('');
                }}>
                  <TableCell className="font-medium">{order.number}</TableCell>
                  <TableCell>{lookups.customers.find((c) => c.id === order.customerId)?.name ?? order.customerId}</TableCell>
                  <TableCell>{new Date(order.orderDate).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant={['FULFILLED', 'CLOSED'].includes(order.status) ? 'success' : order.status === 'DRAFT' ? 'outline' : 'info'}>{salesOrderStatusLabel(order.status)}</Badge></TableCell>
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
                <div className="text-sm text-muted-foreground">Sales order</div>
                <div className="text-lg font-semibold">{detail.data.number}</div>
              </div>
              <Badge variant={['FULFILLED', 'CLOSED'].includes(detail.data.status) ? 'success' : 'info'}>{salesOrderStatusLabel(detail.data.status)}</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Ordered</TableHead><TableHead>Delivered</TableHead><TableHead>Remaining</TableHead><TableHead>Unit price</TableHead></TableRow></TableHeader>
              <TableBody>
                {(detail.data.lines ?? []).map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}</TableCell>
                    <TableCell>{line.quantity}</TableCell>
                    <TableCell>{line.deliveredQuantity}</TableCell>
                    <TableCell>{line.remainingQuantity ?? '0.000000'}</TableCell>
                    <TableCell>{line.unitPrice}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-wrap gap-2">
              {canCreate && detail.data.status === 'DRAFT' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'submit' })}>Submit</Button>
              )}
              {canApprove && detail.data.status === 'SUBMITTED' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'approve' })}>Approve</Button>
              )}
              {canApprove && detail.data.status === 'APPROVED' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'confirm' })}>Confirm</Button>
              )}
              {canApprove && ['DRAFT', 'SUBMITTED', 'APPROVED', 'CONFIRMED'].includes(detail.data.status) && (
                <Button variant="destructive" onClick={() => {
                  const reason = window.prompt('Cancellation reason');
                  if (reason) action.mutate({ id: detail.data!.id, path: 'cancel', body: { reason } });
                }}>Cancel</Button>
              )}
              {canApprove && detail.data.status === 'FULFILLED' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'close' })}>Close</Button>
              )}
              <PrintButton docType="sales_order" id={detail.data.id} />
            </div>

            {canDeliver && ['CONFIRMED', 'PARTIALLY_FULFILLED'].includes(detail.data.status) && (
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <Label htmlFor="so-delivery-line">Order line</Label>
                  <Select id="so-delivery-line" value={deliveryLineId} onChange={(e) => {
                    setDeliveryLineId(e.target.value);
                    const line = detail.data!.lines?.find((item) => item.id === e.target.value);
                    if (line) setDeliveryQuantity(line.remainingQuantity ?? '0');
                  }}>
                    <option value="">Select line</option>
                    {(detail.data.lines ?? []).map((line) => (
                      <option key={line.id} value={line.id}>
                        {lookups.products.find((p) => p.id === line.productId)?.sku} — remaining {line.remainingQuantity ?? '0'}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="so-delivery-qty">Delivery quantity</Label>
                  <Input id="so-delivery-qty" value={deliveryQuantity} onChange={(e) => setDeliveryQuantity(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button disabled={!deliveryLineId || !isPositiveDecimal(deliveryQuantity)} onClick={() => createDelivery.mutate()}>Create delivery</Button>
                </div>
              </div>
            )}

            {(deliveries.data ?? []).length > 0 && (
              <Table>
                <TableHeader><TableRow><TableHead>Delivery</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {(deliveries.data ?? []).map((delivery) => (
                    <TableRow key={delivery.id}>
                      <TableCell className="font-medium">{delivery.number}</TableCell>
                      <TableCell><Badge variant={delivery.status === 'POSTED' ? 'success' : 'outline'}>{delivery.status}</Badge></TableCell>
                      <TableCell>
                        {canDeliver && delivery.status === 'DRAFT' && (
                          <Button size="sm" onClick={() => postDelivery.mutate(delivery.id)}>Post</Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {selected && detail.data && (
        <ActivityPanel entityType="sales_order" entityId={detail.data.id} />
      )}
    </div>
  );
}