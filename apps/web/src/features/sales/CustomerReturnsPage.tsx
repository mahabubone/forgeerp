import {
  Badge,
  Button,
  Card,
  CardContent,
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
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useSalesLookups } from './lookups';
import { PrintButton } from '../print/PrintButton';

interface ReturnLine {
  productId: string;
  quantity: string;
  unitPrice: string;
}
interface CustomerReturn {
  id: string;
  number: string;
  customerId: string;
  status: string;
  creditNoteId: string | null;
}
interface DeliveryLine {
  id: string;
  productId: string;
  quantity: string;
}

export function CustomerReturnsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canCreate = hasPermission(PERMISSION.salesCreate);
  const canPost = hasPermission(PERMISSION.financePost);

  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [deliveryId, setDeliveryId] = useState('');
  const [reason, setReason] = useState('');
  const [lines, setLines] = useState<Record<string, { quantity: string; unitPrice: string }>>({});
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['sales', 'customer-returns'],
    queryFn: () => api.get<CustomerReturn[]>('/customer-returns'),
  });
  const deliveries = useQuery({
    queryKey: ['sales', 'deliveries', 'posted'],
    queryFn: () => api.get<{ id: string; number: string; customerId?: string }[]>('/deliveries?status=POSTED'),
  });
  const deliveryDetail = useQuery({
    queryKey: ['sales', 'delivery', deliveryId],
    queryFn: () => api.get<{ lines: DeliveryLine[] }>(`/deliveries/${deliveryId}`),
    enabled: Boolean(deliveryId),
  });

  const create = useMutation({
    mutationFn: () => {
      const payloadLines: ReturnLine[] = Object.entries(lines)
        .filter(([, value]) => value.quantity && Number(value.quantity) > 0)
        .map(([productId, value]) => ({ productId, quantity: value.quantity, unitPrice: value.unitPrice || '0' }));
      return api.post<CustomerReturn>('/customer-returns', {
        customerId,
        warehouseId,
        deliveryId: deliveryId || undefined,
        returnDate: new Date().toISOString().slice(0, 10),
        reason,
        lines: payloadLines,
      });
    },
    onSuccess: async () => {
      setError(null);
      setReason('');
      setLines({});
      await queryClient.invalidateQueries({ queryKey: ['sales', 'customer-returns'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const post = useMutation({
    mutationFn: (id: string) => api.post<CustomerReturn>(`/customer-returns/${id}/post`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sales', 'customer-returns'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const canSubmit = customerId && warehouseId && reason.trim() && Object.values(lines).some((l) => l.quantity && Number(l.quantity) > 0);

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading returns" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Customer Returns" description="Return goods to stock and issue a credit note." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="cr-customer">Customer</Label>
              <Select id="cr-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer</option>
                {lookups.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="cr-warehouse">Warehouse</Label>
              <Select id="cr-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="cr-delivery">Delivery (optional)</Label>
              <Select id="cr-delivery" value={deliveryId} onChange={(e) => { setDeliveryId(e.target.value); setLines({}); }}>
                <option value="">None</option>
                {(deliveries.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.number}</option>)}
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="cr-reason">Reason</Label>
              <Input id="cr-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Damaged goods" />
            </div>
            <div className="flex items-end">
              <Button disabled={!canSubmit} onClick={() => create.mutate()}>Create return</Button>
            </div>
            {deliveryDetail.data && deliveryDetail.data.lines.length > 0 && (
              <div className="md:col-span-3 space-y-2">
                {deliveryDetail.data.lines.map((line) => (
                  <div key={line.id} className="grid grid-cols-3 items-end gap-2">
                    <span className="text-sm text-muted-foreground col-span-1">
                      {lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}
                    </span>
                    <div>
                      <Label htmlFor={`cr-qty-${line.id}`}>Quantity</Label>
                      <Input id={`cr-qty-${line.id}`} value={lines[line.productId]?.quantity ?? ''} onChange={(e) => setLines((prev) => ({ ...prev, [line.productId]: { quantity: e.target.value, unitPrice: prev[line.productId]?.unitPrice ?? '' } }))} />
                    </div>
                    <div>
                      <Label htmlFor={`cr-price-${line.id}`}>Unit price</Label>
                      <Input id={`cr-price-${line.id}`} value={lines[line.productId]?.unitPrice ?? ''} onChange={(e) => setLines((prev) => ({ ...prev, [line.productId]: { quantity: prev[line.productId]?.quantity ?? '', unitPrice: e.target.value } }))} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No returns" description="Customer returns will appear here once created." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Credit note</TableHead>
                  {canPost && <TableHead />}
                  <TableHead>Print</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.number}</TableCell>
                    <TableCell>{lookups.customers.find((c) => c.id === record.customerId)?.name ?? record.customerId}</TableCell>
                    <TableCell><Badge variant={record.status === 'POSTED' ? 'success' : 'outline'}>{record.status}</Badge></TableCell>
                    <TableCell>{record.creditNoteId ? 'Issued' : '—'}</TableCell>
                    {canPost && (
                      <TableCell>
                        {record.status === 'DRAFT' && <Button size="sm" onClick={() => post.mutate(record.id)}>Post</Button>}
                      </TableCell>
                    )}
                    <TableCell>
                      {record.creditNoteId && <PrintButton docType="credit_note" id={record.creditNoteId} />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}