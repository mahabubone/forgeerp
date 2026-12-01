import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Requisition } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { documentStatusLabel, documentStatusVariant } from '../../lib/procurement';
import { useProcurementLookups } from './lookups';

export function RequisitionsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useProcurementLookups();
  const canCreate = hasPermission(PERMISSION.procurementCreate);
  const canApprove = hasPermission(PERMISSION.procurementApprove);
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [selected, setSelected] = useState<Requisition | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['procurement', 'requisitions'],
    queryFn: () => api.get<Requisition[]>('/purchase-requisitions'),
  });

  const detail = useQuery({
    queryKey: ['procurement', 'requisition', selected?.id],
    queryFn: () => api.get<Requisition>(`/purchase-requisitions/${selected!.id}`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<Requisition>('/purchase-requisitions', {
        warehouseId,
        notes: notes || undefined,
        lines: [{ productId, unitId, quantity }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setNotes('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'requisitions'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) =>
      api.post(`/purchase-requisitions/${id}/${path}`, body),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['procurement', 'requisitions'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['procurement', 'requisition', selected.id] });
        await queryClient.invalidateQueries({ queryKey: ['procurement', 'purchase-orders'] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading requisitions" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Requisitions" description="Request materials and route them for approval." />

      {error && <Alert variant="error">{error}</Alert>}

      {canCreate && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-5">
            <div>
              <Label htmlFor="req-warehouse">Warehouse</Label>
              <Select id="req-warehouse" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
                <option value="">Select warehouse</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code} — {warehouse.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="req-product">Product</Label>
              <Select id="req-product" value={productId} onChange={(e) => {
                setProductId(e.target.value);
                const product = lookups.products.find((item) => item.id === e.target.value);
                if (product) setUnitId(product.baseUnitId);
              }}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="req-unit">Unit</Label>
              <Select id="req-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Select unit</option>
                {lookups.units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="req-quantity">Quantity</Label>
              <Input id="req-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0.000000" />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!warehouseId || !productId || !unitId || !isPositiveDecimal(quantity) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create requisition
              </Button>
            </div>
            <div className="md:col-span-5">
              <Label htmlFor="req-notes">Notes</Label>
              <Input id="req-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </CardContent>
        </Card>
      )}

      {list.data.length === 0 ? (
        <Card><CardContent>No requisitions yet.</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Warehouse</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Linked PO</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((requisition) => (
                  <TableRow key={requisition.id} className="cursor-pointer" onClick={() => setSelected(requisition)}>
                    <TableCell className="font-medium">{requisition.number}</TableCell>
                    <TableCell>{lookups.warehouses.find((w) => w.id === requisition.warehouseId)?.name ?? requisition.warehouseId}</TableCell>
                    <TableCell><Badge variant={documentStatusVariant(requisition.status)}>{documentStatusLabel(requisition.status)}</Badge></TableCell>
                    <TableCell>{new Date(requisition.createdAt).toLocaleDateString()}</TableCell>
                    <TableCell>{requisition.purchaseOrderId ? <Badge variant="success">Converted</Badge> : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {selected && detail.data && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm text-muted-foreground">Requisition</div>
                <div className="text-lg font-semibold">{detail.data.number}</div>
              </div>
              <Badge variant={documentStatusVariant(detail.data.status)}>{documentStatusLabel(detail.data.status)}</Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow><TableHead>Product</TableHead><TableHead>Quantity</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {(detail.data.lines ?? []).map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{lookups.products.find((p) => p.id === line.productId)?.name ?? line.productId}</TableCell>
                    <TableCell>{line.quantity}</TableCell>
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
                <div className="flex items-end gap-2">
                  <div>
                    <Label htmlFor="req-supplier">Supplier</Label>
                    <Select id="req-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                      <option value="">Select supplier</option>
                      {lookups.suppliers.map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>{supplier.code} — {supplier.name}</option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    disabled={!supplierId}
                    onClick={() => action.mutate({
                      id: detail.data!.id,
                      path: 'convert',
                      body: { supplierId, orderDate: new Date().toISOString().slice(0, 10) },
                    })}
                  >
                    Convert to purchase order
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
