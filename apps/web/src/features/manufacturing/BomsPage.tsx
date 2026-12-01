import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Bom } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { isPositiveDecimal } from '../../lib/decimal';
import { bomStatusLabel } from '../../lib/manufacturing';
import { useManufacturingLookups } from './lookups';

export function BomsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useManufacturingLookups();
  const canPlan = hasPermission(PERMISSION.productionPlan);
  const [productId, setProductId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [scrap, setScrap] = useState('0');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['manufacturing', 'boms'],
    queryFn: () => api.get<Bom[]>('/boms'),
  });

  const create = useMutation({
    mutationFn: () =>
      api.post<Bom>('/boms', {
        productId,
        components: [{ componentProductId: componentId, quantity, unitId, scrapPercent: scrap || '0' }],
      }),
    onSuccess: async () => {
      setQuantity('');
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms'] });
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms', 'active'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const action = useMutation({
    mutationFn: ({ id, path }: { id: string; path: string }) => api.post(`/boms/${id}/${path}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms'] });
      await queryClient.invalidateQueries({ queryKey: ['manufacturing', 'boms', 'active'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || lookups.isLoading) return <LoadingState label="Loading bills of materials" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Bills of Materials" description="Define product composition and activate revisions." />
      {error && <Alert variant="error">{error}</Alert>}

      {canPlan && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-6">
            <div>
              <Label htmlFor="bom-product">Finished product</Label>
              <Select id="bom-product" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select product</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku} — {product.name}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bom-component">Component</Label>
              <Select id="bom-component" value={componentId} onChange={(e) => {
                setComponentId(e.target.value);
                const product = lookups.products.find((item) => item.id === e.target.value);
                if (product) setUnitId(product.baseUnitId);
              }}>
                <option value="">Select component</option>
                {lookups.products.map((product) => (
                  <option key={product.id} value={product.id}>{product.sku}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bom-unit">Unit</Label>
              <Select id="bom-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Unit</option>
                {lookups.units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.code}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="bom-quantity">Quantity</Label>
              <Input id="bom-quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bom-scrap">Scrap %</Label>
              <Input id="bom-scrap" value={scrap} onChange={(e) => setScrap(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!productId || !componentId || !unitId || !isPositiveDecimal(quantity) || create.isPending}
                onClick={() => create.mutate()}
              >
                Create revision
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Revision</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {list.data.map((bom) => (
                <TableRow key={bom.id}>
                  <TableCell>{lookups.products.find((p) => p.id === bom.productId)?.name ?? bom.productId}</TableCell>
                  <TableCell>{bom.revision}</TableCell>
                  <TableCell><Badge variant={bom.status === 'ACTIVE' ? 'success' : bom.status === 'DRAFT' ? 'outline' : 'secondary'}>{bomStatusLabel(bom.status)}</Badge></TableCell>
                  <TableCell>
                    {canPlan && ['DRAFT', 'INACTIVE'].includes(bom.status) && (
                      <Button size="sm" onClick={() => action.mutate({ id: bom.id, path: 'activate' })}>Activate</Button>
                    )}
                    {canPlan && bom.status === 'ACTIVE' && (
                      <Button size="sm" variant="outline" onClick={() => action.mutate({ id: bom.id, path: 'deactivate' })}>Deactivate</Button>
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