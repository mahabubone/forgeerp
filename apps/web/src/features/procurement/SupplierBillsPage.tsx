import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { BillMatching, SupplierBill } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import {
  documentStatusLabel,
  documentStatusVariant,
  formatVariance,
  hasVariance,
} from '../../lib/procurement';
import { useProcurementLookups } from './lookups';

export function SupplierBillsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useProcurementLookups();
  const canCreate = hasPermission(PERMISSION.procurementCreate);
  const canPost = hasPermission(PERMISSION.financePost);
  const [supplierId, setSupplierId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [selected, setSelected] = useState<SupplierBill | null>(null);
  const [acknowledge, setAcknowledge] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bills = useQuery({
    queryKey: ['procurement', 'supplier-bills'],
    queryFn: () => api.get<SupplierBill[]>('/supplier-bills'),
  });
  const orders = useQuery({
    queryKey: ['procurement', 'purchase-orders'],
    queryFn: () => api.get<Array<{ id: string; number: string; supplierId: string }>>('/purchase-orders'),
  });
  const matching = useQuery({
    queryKey: ['procurement', 'bill-matching', selected?.id],
    queryFn: () => api.get<BillMatching>(`/supplier-bills/${selected!.id}/matching`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<SupplierBill>('/supplier-bills', {
        supplierId,
        purchaseOrderId: purchaseOrderId || undefined,
        billDate: new Date().toISOString().slice(0, 10),
        lines: [{ productId, quantity, unitPrice }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setUnitPrice('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'supplier-bills'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const post = useMutation({
    mutationFn: (id: string) =>
      api.post(`/supplier-bills/${id}/post`, acknowledge ? { acknowledgeVariance: true } : {}),
    onSuccess: async () => {
      setError(null);
      setAcknowledge(false);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'supplier-bills'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['procurement', 'bill-matching', selected.id] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (bills.isPending || lookups.isLoading) return <LoadingState label="Loading supplier bills" />;
  if (bills.error) return <ErrorState message={getErrorMessage(bills.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Supplier Bills" description="Record supplier obligations and review matching variances." />
      {error && <Alert variant="error">{error}</Alert>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-6">
            <div>
              <Label htmlFor="sb-supplier">Supplier</Label>
              <Select id="sb-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Select supplier</option>
                {lookups.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>{supplier.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sb-order">Purchase order</Label>
              <Select id="sb-order" value={purchaseOrderId} onChange={(e) => setPurchaseOrderId(e.target.value)}>
                <option value="">No order</option>
                {(orders.data ?? [])
                  .filter((order) => !supplierId || order.supplierId === supplierId)
                  .map((order) => (
                    <option key={order.id} value={order.id}>{order.number}</option>
                  ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sb-product">Product</Label>
              <Select id="sb-product" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="sb-quantity">Quantity</Label>
              <Input id="sb-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sb-price">Unit price</Label>
              <Input id="sb-price" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!supplierId || !productId || !isPositiveDecimal(quantity) || !isPositiveDecimal(unitPrice) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create bill
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Supplier</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead>Variance</TableHead></TableRow></TableHeader>
            <TableBody>
              {bills.data.map((bill) => (
                <TableRow key={bill.id} className="cursor-pointer" onClick={() => setSelected(bill)}>
                  <TableCell className="font-medium">{bill.number}</TableCell>
                  <TableCell>{lookups.suppliers.find((s) => s.id === bill.supplierId)?.name ?? bill.supplierId}</TableCell>
                  <TableCell>{bill.total}</TableCell>
                  <TableCell><Badge variant={documentStatusVariant(bill.status)}>{documentStatusLabel(bill.status)}</Badge></TableCell>
                  <TableCell>{bill.acknowledgedVariance ? 'Acknowledged' : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selected && matching.data && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Supplier bill</div>
                <div className="text-lg font-semibold">{selected.number}</div>
              </div>
              <Badge variant={documentStatusVariant(selected.status)}>{documentStatusLabel(selected.status)}</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Billed qty</TableHead><TableHead>Received</TableHead><TableHead>Billed price</TableHead><TableHead>Ordered price</TableHead><TableHead>Qty variance</TableHead><TableHead>Price variance</TableHead></TableRow></TableHeader>
              <TableBody>
                {matching.data.lines.map((line) => (
                  <TableRow key={line.billLineId}>
                    <TableCell>{lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}</TableCell>
                    <TableCell>{line.billedQuantity}</TableCell>
                    <TableCell>{line.receivedQuantity}</TableCell>
                    <TableCell>{line.billedUnitPrice}</TableCell>
                    <TableCell>{line.orderedUnitPrice}</TableCell>
                    <TableCell>{formatVariance(line.quantityVariance)}</TableCell>
                    <TableCell>{formatVariance(line.priceVariance)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {hasVariance({ quantityVariance: matching.data.lines[0]?.quantityVariance ?? '0', priceVariance: matching.data.lines[0]?.priceVariance ?? '0' }) || matching.data.hasVariance ? (
              <Alert variant="warning">
                This bill has variances against the order and receipts. Posting requires explicit acknowledgement.
              </Alert>
            ) : null}
            {canPost && selected.status === 'DRAFT' && (
              <div className="flex flex-wrap items-center gap-3">
                {matching.data.hasVariance && (
                  <div className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={acknowledge}
                      onCheckedChange={setAcknowledge}
                      aria-label="Acknowledge variances"
                    />
                    <span>Acknowledge variances</span>
                  </div>
                )}
                <Button
                  disabled={matching.data.hasVariance && !acknowledge}
                  onClick={() => {
                    if (window.confirm('Post this supplier bill?')) post.mutate(selected.id);
                  }}
                >
                  Post bill
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
