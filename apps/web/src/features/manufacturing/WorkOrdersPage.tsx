import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { WorkOrder } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { canReleaseWorkOrder, outputRemaining, workOrderStatusLabel } from '../../lib/manufacturing';
import { useManufacturingLookups } from './lookups';

export function WorkOrdersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useManufacturingLookups();
  const canPlan = hasPermission(PERMISSION.productionPlan);
  const canExecute = hasPermission(PERMISSION.productionExecute);
  const [productId, setProductId] = useState('');
  const [bomId, setBomId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [sourceWarehouseId, setSourceWarehouseId] = useState('');
  const [outputWarehouseId, setOutputWarehouseId] = useState('');
  const [selected, setSelected] = useState<WorkOrder | null>(null);
  const [requirementId, setRequirementId] = useState('');
  const [issueQuantity, setIssueQuantity] = useState('');
  const [consumed, setConsumed] = useState('');
  const [scrap, setScrap] = useState('0');
  const [scrapReason, setScrapReason] = useState('');
  const [outputQuantity, setOutputQuantity] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['manufacturing', 'work-orders'],
    queryFn: () => api.get<WorkOrder[]>('/work-orders'),
  });
  const detail = useQuery({
    queryKey: ['manufacturing', 'work-order', selected?.id],
    queryFn: () => api.get<WorkOrder>(`/work-orders/${selected!.id}`),
    enabled: selected !== null,
  });
  const cost = useQuery({
    queryKey: ['manufacturing', 'work-order-cost', selected?.id],
    queryFn: () => api.get<{ materialCost: string }>(`/work-orders/${selected!.id}/cost`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<WorkOrder>('/work-orders', {
        productId,
        bomId,
        plannedQuantity: quantity,
        sourceWarehouseId,
        outputWarehouseId,
      }),
    onSuccess: async () => {
      setQuantity('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) =>
      api.post(`/work-orders/${id}/${path}`, body),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      if (selected) {
        await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', selected.id] });
        await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order-cost', selected.id] });
      }
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const issue = useMutation({
    mutationFn: () =>
      api.post(`/work-orders/${selected!.id}/material-issues`, {
        warehouseId: selected!.sourceWarehouseId,
        issueDate: new Date().toISOString().slice(0, 10),
        lines: [{ requirementId, quantity: issueQuantity }],
      }),
    onSuccess: async () => {
      setIssueQuantity('');
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const consumption = useMutation({
    mutationFn: () =>
      api.post(`/work-orders/${selected!.id}/consumption`, {
        requirementId,
        consumedQuantity: consumed,
        scrapQuantity: scrap || '0',
        scrapReason: scrapReason || undefined,
      }),
    onSuccess: async () => {
      setConsumed('');
      setScrap('0');
      setScrapReason('');
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order-cost', selected!.id] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const output = useMutation({
    mutationFn: () =>
      api.post(`/work-orders/${selected!.id}/outputs`, {
        quantity: outputQuantity,
        outputDate: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: async () => {
      setOutputQuantity('');
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'work-order', selected!.id] });
      await queryClient.invalidateQueries({ queryKey: ['inventory'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading work orders" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  const activeBoms = lookups.boms.filter((bom) => bom.productId === productId);
  const current = detail.data ?? selected;

  return (
    <div className="space-y-4">
      <PageHeader title="Work Orders" description="Plan production, issue materials, and record output." />
      {error && <Alert variant="error">{error}</Alert>}

      {canPlan && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-6">
            <div>
              <Label htmlFor="wo-product">Product</Label>
              <Select id="wo-product" value={productId} onChange={(e) => {
                setProductId(e.target.value);
                setBomId('');
              }}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="wo-bom">Active BOM</Label>
              <Select id="wo-bom" value={bomId} onChange={(e) => setBomId(e.target.value)} disabled={!productId}>
                <option value="">Select BOM</option>
                {activeBoms.map((bom) => (
                  <option key={bom.id} value={bom.id}>{bom.revision}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="wo-quantity">Planned quantity</Label>
              <Input id="wo-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="wo-source">Source warehouse</Label>
              <Select id="wo-source" value={sourceWarehouseId} onChange={(e) => setSourceWarehouseId(e.target.value)}>
                <option value="">Source</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="wo-output">Output warehouse</Label>
              <Select id="wo-output" value={outputWarehouseId} onChange={(e) => setOutputWarehouseId(e.target.value)}>
                <option value="">Output</option>
                {lookups.warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                disabled={!productId || !bomId || !isPositiveDecimal(quantity) || !sourceWarehouseId || !outputWarehouseId || create.isPending}
                onClick={() => create.mutate()}
              >
                Create work order
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Product</TableHead><TableHead>Planned</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.data.map((workOrder) => (
                <TableRow key={workOrder.id} className="cursor-pointer" onClick={() => {
                  setSelected(workOrder);
                  setRequirementId('');
                }}>
                  <TableCell className="font-medium">{workOrder.number}</TableCell>
                  <TableCell>{lookups.products.find((p) => p.id === workOrder.productId)?.name ?? workOrder.productId}</TableCell>
                  <TableCell>{workOrder.plannedQuantity}</TableCell>
                  <TableCell><Badge variant={workOrder.status === 'COMPLETED' || workOrder.status === 'CLOSED' ? 'success' : workOrder.status === 'DRAFT' ? 'outline' : 'info'}>{workOrderStatusLabel(workOrder.status)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {current && detail.data && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Work order</div>
                <div className="text-lg font-semibold">{current.number}</div>
              </div>
              <Badge variant={current.status === 'COMPLETED' || current.status === 'CLOSED' ? 'success' : 'info'}>{workOrderStatusLabel(current.status)}</Badge>
            </div>

            <Table>
              <TableHeader><TableRow><TableHead>Component</TableHead><TableHead>Required</TableHead><TableHead>Available</TableHead><TableHead>Shortage</TableHead><TableHead>Issued</TableHead><TableHead>Consumed</TableHead><TableHead>Scrap</TableHead></TableRow></TableHeader>
              <TableBody>
                {(detail.data.requirements ?? []).map((requirement) => (
                  <TableRow key={requirement.id}>
                    <TableCell>{lookups.products.find((p) => p.id === requirement.componentProductId)?.name ?? requirement.componentProductId}</TableCell>
                    <TableCell>{requirement.quantity}</TableCell>
                    <TableCell>{requirement.available ?? '0.000000'}</TableCell>
                    <TableCell>{requirement.shortage ?? '0.000000'}</TableCell>
                    <TableCell>{requirement.issuedQuantity}</TableCell>
                    <TableCell>{requirement.consumedQuantity}</TableCell>
                    <TableCell>{requirement.scrapQuantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="text-sm text-muted-foreground">
              Completed output: {detail.data.completedQuantity ?? '0.000000'} · Remaining: {detail.data.remainingOutput ?? outputRemaining(current.plannedQuantity, '0')}
              {cost.data ? ` · Material cost: ${cost.data.materialCost}` : ''}
            </div>

            {canPlan && canReleaseWorkOrder(current.status) && (
              <Button onClick={() => action.mutate({ id: current.id, path: 'release', body: {} })}>Release</Button>
            )}
            {canExecute && current.status === 'RELEASED' && (
              <Button onClick={() => action.mutate({ id: current.id, path: 'start' })}>Start</Button>
            )}
            {canPlan && current.status === 'IN_PROGRESS' && (
              <Button variant="outline" onClick={() => action.mutate({ id: current.id, path: 'hold' })}>Hold</Button>
            )}
            {canPlan && current.status === 'ON_HOLD' && (
              <Button onClick={() => action.mutate({ id: current.id, path: 'resume' })}>Resume</Button>
            )}
            {canPlan && current.status === 'COMPLETED' && (
              <Button onClick={() => action.mutate({ id: current.id, path: 'close' })}>Close</Button>
            )}

            {canExecute && ['RELEASED', 'IN_PROGRESS', 'PARTIALLY_COMPLETED'].includes(current.status) && (
              <div className="grid gap-3 md:grid-cols-3">
                <div>
                  <Label htmlFor="wo-req">Requirement</Label>
                  <Select id="wo-req" value={requirementId} onChange={(e) => setRequirementId(e.target.value)}>
                    <option value="">Select requirement</option>
                    {(detail.data.requirements ?? []).map((requirement) => (
                      <option key={requirement.id} value={requirement.id}>
                        {lookups.products.find((p) => p.id === requirement.componentProductId)?.sku} — required {requirement.quantity}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="wo-issue-qty">Issue quantity</Label>
                  <Input id="wo-issue-qty" value={issueQuantity} onChange={(e) => setIssueQuantity(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button disabled={!requirementId || !isPositiveDecimal(issueQuantity)} onClick={() => issue.mutate()}>Issue</Button>
                </div>
                <div>
                  <Label htmlFor="wo-consumed">Consumed</Label>
                  <Input id="wo-consumed" value={consumed} onChange={(e) => setConsumed(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="wo-scrap">Scrap</Label>
                  <Input id="wo-scrap" value={scrap} onChange={(e) => setScrap(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="wo-scrap-reason">Scrap reason</Label>
                  <Input id="wo-scrap-reason" value={scrapReason} onChange={(e) => setScrapReason(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button disabled={!requirementId || !isPositiveDecimal(consumed)} onClick={() => consumption.mutate()}>Record consumption</Button>
                </div>
              </div>
            )}

            {canExecute && ['IN_PROGRESS', 'PARTIALLY_COMPLETED'].includes(current.status) && (
              <div className="flex items-end gap-2">
                <div>
                  <Label htmlFor="wo-output-qty">Output quantity</Label>
                  <Input id="wo-output-qty" value={outputQuantity} onChange={(e) => setOutputQuantity(e.target.value)} />
                </div>
                <Button disabled={!isPositiveDecimal(outputQuantity)} onClick={() => output.mutate()}>Record output</Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}