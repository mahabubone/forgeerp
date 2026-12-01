import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { GoodsReceipt, PurchaseOrder, PurchaseOrderLine } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { documentStatusLabel, documentStatusVariant } from '../../lib/procurement';
import { useProcurementLookups } from './lookups';

export function GoodsReceiptsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useProcurementLookups();
  const canReceive = hasPermission(PERMISSION.inventoryReceive);
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [lineId, setLineId] = useState('');
  const [received, setReceived] = useState('');
  const [accepted, setAccepted] = useState('');
  const [rejected, setRejected] = useState('0');
  const [unitCost, setUnitCost] = useState('');
  const [error, setError] = useState<string | null>(null);

  const orders = useQuery({
    queryKey: ['procurement', 'purchase-orders', 'receivable'],
    queryFn: () => api.get<PurchaseOrder[]>('/purchase-orders'),
  });
  const receivables = useQuery({
    queryKey: ['procurement', 'receivables', purchaseOrderId],
    queryFn: () => api.get<PurchaseOrderLine[]>(`/purchase-orders/${purchaseOrderId}/receivables`),
    enabled: purchaseOrderId !== '',
  });
  const receipts = useQuery({
    queryKey: ['procurement', 'goods-receipts'],
    queryFn: () => api.get<GoodsReceipt[]>('/goods-receipts'),
  });

  const selectedOrder = orders.data?.find((order) => order.id === purchaseOrderId);
  const selectedLine = receivables.data?.find((line) => line.id === lineId);

  const create = useMutation({
    mutationFn: () =>
      api.post<GoodsReceipt>('/goods-receipts', {
        warehouseId: selectedOrder!.warehouseId,
        receiptDate: new Date().toISOString().slice(0, 10),
        sourceType: 'purchase_order',
        purchaseOrderId,
        lines: [{
          purchaseOrderLineId: lineId,
          productId: selectedLine!.productId,
          receivedQuantity: received,
          acceptedQuantity: accepted,
          rejectedQuantity: rejected,
          unitCost: unitCost || undefined,
        }],
      }),
    onSuccess: async () => {
      setReceived('');
      setAccepted('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'goods-receipts'] });
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const post = useMutation({
    mutationFn: (id: string) => api.post(`/goods-receipts/${id}/post`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'goods-receipts'] });
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (receipts.isPending || lookups.isLoading) return <LoadingState label="Loading goods receipts" />;
  if (receipts.error) return <ErrorState message={getErrorMessage(receipts.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Goods Receipts" description="Receive purchased goods and post stock movements." />
      {error && <Alert variant="error">{error}</Alert>}

      {canReceive && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-6">
            <div className="md:col-span-2">
              <Label htmlFor="gr-order">Purchase order</Label>
              <Select id="gr-order" value={purchaseOrderId} onChange={(e) => {
                setPurchaseOrderId(e.target.value);
                setLineId('');
              }}>
                <option value="">Select purchase order</option>
                {(orders.data ?? [])
                  .filter((order) => ['APPROVED', 'SENT', 'PARTIALLY_RECEIVED'].includes(order.status))
                  .map((order) => (
                    <option key={order.id} value={order.id}>{order.number}</option>
                  ))}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="gr-line">Order line</Label>
              <Select id="gr-line" value={lineId} onChange={(e) => {
                setLineId(e.target.value);
                const line = receivables.data?.find((item) => item.id === e.target.value);
                if (line) {
                  setReceived(line.remainingQuantity ?? '0');
                  setAccepted(line.remainingQuantity ?? '0');
                  setUnitCost(line.unitPrice);
                }
              }} disabled={!purchaseOrderId}>
                <option value="">Select line</option>
                {(receivables.data ?? []).map((line) => (
                  <option key={line.id} value={line.id}>
                    {lookups.products.find((product) => product.id === line.productId)?.sku ?? line.productId} — remaining {line.remainingQuantity}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="gr-received">Received</Label>
              <Input id="gr-received" value={received} onChange={(e) => setReceived(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="gr-accepted">Accepted</Label>
              <Input id="gr-accepted" value={accepted} onChange={(e) => setAccepted(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="gr-rejected">Rejected</Label>
              <Input id="gr-rejected" value={rejected} onChange={(e) => setRejected(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="gr-cost">Unit cost</Label>
              <Input id="gr-cost" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} />
            </div>
            <div className="flex items-end md:col-span-5">
              <Button
                disabled={!purchaseOrderId || !lineId || !selectedLine || !isPositiveDecimal(received) || !isPositiveDecimal(accepted) || !isPositiveDecimal(rejected) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create receipt
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Warehouse</TableHead><TableHead>Status</TableHead><TableHead>Posted</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {receipts.data.map((receipt) => (
                <TableRow key={receipt.id}>
                  <TableCell className="font-medium">{receipt.number}</TableCell>
                  <TableCell>{lookups.warehouses.find((w) => w.id === receipt.warehouseId)?.name ?? receipt.warehouseId}</TableCell>
                  <TableCell><Badge variant={documentStatusVariant(receipt.status)}>{documentStatusLabel(receipt.status)}</Badge></TableCell>
                  <TableCell>{receipt.status === 'POSTED' ? 'Yes' : 'No'}</TableCell>
                  <TableCell>
                    {canReceive && receipt.status === 'DRAFT' && (
                      <Button size="sm" onClick={() => post.mutate(receipt.id)}>Post</Button>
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
