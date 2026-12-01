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
import { useSalesLookups } from '../sales/lookups';

interface SupplierReturn {
  id: string;
  number: string;
  supplierId: string;
  status: string;
}

export function SupplierReturnsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canCreate = hasPermission(PERMISSION.procurementCreate);
  const canPost = hasPermission(PERMISSION.inventoryIssue);

  const [supplierId, setSupplierId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [receiptId, setReceiptId] = useState('');
  const [reason, setReason] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['procurement', 'supplier-returns'],
    queryFn: () => api.get<SupplierReturn[]>('/supplier-returns'),
  });
  const receipts = useQuery({
    queryKey: ['procurement', 'goods-receipts', 'posted'],
    queryFn: () => api.get<{ id: string; number: string }[]>('/goods-receipts?status=POSTED'),
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<SupplierReturn>('/supplier-returns', {
        supplierId,
        warehouseId,
        receiptId: receiptId || undefined,
        returnDate: new Date().toISOString().slice(0, 10),
        reason,
        lines: productId && quantity ? [{ productId, quantity }] : [],
      }),
    onSuccess: async () => {
      setError(null);
      setReason('');
      setQuantity('');
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'supplier-returns'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const post = useMutation({
    mutationFn: (id: string) => api.post<SupplierReturn>(`/supplier-returns/${id}/post`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'supplier-returns'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const canSubmit = supplierId && warehouseId && reason.trim() && productId && quantity;

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading returns" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Supplier Returns" description="Return received goods to the supplier and remove stock." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="sr-supplier">Supplier</Label>
              <Select id="sr-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Select supplier</option>
                {lookups.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="sr-warehouse">Warehouse</Label>
              <Select id="sr-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="sr-receipt">Receipt (optional)</Label>
              <Select id="sr-receipt" value={receiptId} onChange={(e) => setReceiptId(e.target.value)}>
                <option value="">None</option>
                {(receipts.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.number}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="sr-product">Product</Label>
              <Select id="sr-product" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {lookups.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="sr-qty">Quantity</Label>
              <Input id="sr-qty" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="sr-reason">Reason</Label>
              <Input id="sr-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Defective" />
            </div>
            <div className="flex items-end">
              <Button disabled={!canSubmit} onClick={() => create.mutate()}>Create return</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No returns" description="Supplier returns will appear here once created." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Status</TableHead>
                  {canPost && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.number}</TableCell>
                    <TableCell>{lookups.suppliers.find((s) => s.id === record.supplierId)?.name ?? record.supplierId}</TableCell>
                    <TableCell><Badge variant={record.status === 'POSTED' ? 'success' : 'outline'}>{record.status}</Badge></TableCell>
                    {canPost && (
                      <TableCell>
                        {record.status === 'DRAFT' && <Button size="sm" onClick={() => post.mutate(record.id)}>Post</Button>}
                      </TableCell>
                    )}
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