import { Badge, Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Group { id: string; name: string; groupCurrency: string; }
interface ConsolidationRow { code: string; name: string; accountType: string; debit: string; credit: string; }
interface ConsolidationResult { groupCurrency: string; rows: ConsolidationRow[]; totals: { debit: string; credit: string }; }

export function ConsolidationPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.consolManage);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [childOrgId, setChildOrgId] = useState('');
  const [fromDate, setFromDate] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  const groups = useQuery({
    queryKey: ['treasury', 'consolidation-groups'],
    queryFn: () => api.get<Group[]>('/consolidation-groups'),
  });

  const create = useMutation({
    mutationFn: () => api.post<Group>('/consolidation-groups', { name, ...(currency.trim() ? { groupCurrency: currency.trim().toUpperCase() } : {}) }),
    onSuccess: async () => { setError(null); setName(''); setCurrency(''); await queryClient.invalidateQueries({ queryKey: ['treasury', 'consolidation-groups'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const addMember = useMutation({
    mutationFn: () => api.post(`/consolidation-groups/${selectedId}/members`, { organizationId: childOrgId.trim() }),
    onSuccess: async () => { setChildOrgId(''); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const consolidation = useQuery({
    queryKey: ['treasury', 'consolidation', selectedId, fromDate, toDate],
    queryFn: () => api.get<ConsolidationResult>(`/consolidation-groups/${selectedId}/consolidate?fromDate=${fromDate}&toDate=${toDate}`),
    enabled: Boolean(selectedId),
  });

  if (groups.isPending) return <LoadingState label="Loading groups" />;
  if (groups.error) return <ErrorState message={getErrorMessage(groups.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Consolidation" description="Aggregate child organizations into a group currency. No eliminations." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div><Label htmlFor="cg-name">Group name</Label><Input id="cg-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="cg-currency">Group currency</Label><Input id="cg-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="Base currency" /></div>
            <div className="flex items-end"><Button disabled={!name.trim()} onClick={() => create.mutate()}>Create group</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {groups.data.length === 0 ? (
            <EmptyState title="No groups" description="Create a consolidation group to aggregate organizations." />
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Currency</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {groups.data.map((group) => (
                  <TableRow key={group.id}>
                    <TableCell className="font-medium">{group.name}</TableCell>
                    <TableCell>{group.groupCurrency}</TableCell>
                    <TableCell><Button size="sm" variant="outline" onClick={() => setSelectedId(group.id)}>Open</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardContent className="space-y-3">
            <h3 className="text-sm font-semibold">Consolidated report</h3>
            {canManage && (
              <div className="grid gap-3 md:grid-cols-4">
                <div><Label htmlFor="cg-child">Add child org id</Label><Input id="cg-child" value={childOrgId} onChange={(e) => setChildOrgId(e.target.value)} /></div>
                <div className="flex items-end"><Button disabled={!childOrgId.trim()} onClick={() => addMember.mutate()}>Add member</Button></div>
                <div><Label htmlFor="cg-from">From</Label><Input id="cg-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></div>
                <div><Label htmlFor="cg-to">To</Label><Input id="cg-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></div>
              </div>
            )}
            {consolidation.isPending ? (
              <p className="text-sm text-muted-foreground">Consolidating…</p>
            ) : consolidation.error ? (
              <p className="text-sm text-destructive">{getErrorMessage(consolidation.error)}</p>
            ) : (
              <>
                <Table>
                  <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {consolidation.data.rows.length === 0 ? (
                      <TableRow><TableCell>No posted data in period.</TableCell></TableRow>
                    ) : consolidation.data.rows.map((row) => (
                      <TableRow key={row.code}>
                        <TableCell className="font-medium">{row.code}</TableCell>
                        <TableCell>{row.name}</TableCell>
                        <TableCell><Badge variant="secondary">{row.accountType}</Badge></TableCell>
                        <TableCell className="text-right font-mono text-xs">{row.debit}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{row.credit}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="text-right text-xs text-muted-foreground">
                  Group currency {consolidation.data.groupCurrency} · Debit {consolidation.data.totals.debit} · Credit {consolidation.data.totals.credit}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}