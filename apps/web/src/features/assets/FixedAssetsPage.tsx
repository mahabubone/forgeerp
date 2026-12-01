import { Badge, Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface FixedAsset { id: string; code: string; name: string; cost: string; usefulLifeMonths: number; status: string; }

export function FixedAssetsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.assetsManage);
  const canPost = hasPermission(PERMISSION.financePost);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [life, setLife] = useState('12');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['assets', 'fixed-assets'],
    queryFn: () => api.get<FixedAsset[]>('/fixed-assets'),
  });
  const create = useMutation({
    mutationFn: () => api.post('/fixed-assets', { code, name, cost, acquisitionDate: new Date().toISOString().slice(0, 10), usefulLifeMonths: Number(life) }),
    onSuccess: async () => { setError(null); setCode(''); setName(''); setCost(''); await queryClient.invalidateQueries({ queryKey: ['assets', 'fixed-assets'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const depreciate = useMutation({
    mutationFn: (id: string) => api.post(`/fixed-assets/${id}/depreciate`),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets', 'fixed-assets'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading assets" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Fixed Assets" description="Straight-line depreciation. No revaluation or disposal automation." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-5">
            <div><Label htmlFor="fa-code">Code</Label><Input id="fa-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div><Label htmlFor="fa-name">Name</Label><Input id="fa-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="fa-cost">Cost</Label><Input id="fa-cost" value={cost} onChange={(e) => setCost(e.target.value)} /></div>
            <div><Label htmlFor="fa-life">Useful life (months)</Label><Input id="fa-life" value={life} onChange={(e) => setLife(e.target.value)} /></div>
            <div className="flex items-end"><Button disabled={!code.trim() || name.trim().length < 2 || !cost || !life} onClick={() => create.mutate()}>Add asset</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No assets" description="Fixed assets will appear here." />
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Cost</TableHead><TableHead>Life (months)</TableHead><TableHead>Status</TableHead>{canPost && <TableHead />}</TableRow></TableHeader>
              <TableBody>
                {list.data.map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell className="font-medium">{asset.code}</TableCell>
                    <TableCell>{asset.name}</TableCell>
                    <TableCell className="font-mono text-xs">{asset.cost}</TableCell>
                    <TableCell>{asset.usefulLifeMonths}</TableCell>
                    <TableCell><Badge variant={asset.status === 'active' ? 'success' : 'outline'}>{asset.status}</Badge></TableCell>
                    {canPost && <TableCell><Button size="sm" onClick={() => depreciate.mutate(asset.id)}>Depreciate</Button></TableCell>}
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