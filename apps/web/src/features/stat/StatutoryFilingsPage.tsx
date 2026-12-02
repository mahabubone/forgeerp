import { Alert, Badge, Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Filing {
  id: string;
  type: string;
  period: string;
  status: string;
  summary: { total: string; currency: string; reviewer: string; note: string };
}

export function StatutoryFilingsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.statManage);
  const [type, setType] = useState('vat');
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['stat', 'filings'],
    queryFn: () => api.get<Filing[]>('/statutory-filings'),
  });
  const generate = useMutation({
    mutationFn: () => api.post<Filing>('/statutory-filings/generate', { type, period }),
    onSuccess: async () => { setError(null); await queryClient.invalidateQueries({ queryKey: ['stat', 'filings'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading drafts" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Statutory Drafts" description="Bangladesh VAT and TDS draft summaries from posted journals." />
      <Alert>
        Draft summaries only. A named legal/tax reviewer must sign off before these can be used for any filing.
        The product does not claim statutory compliance.
      </Alert>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div>
              <Label htmlFor="stat-type">Type</Label>
              <select id="stat-type" value={type} onChange={(e) => setType(e.target.value)} className="w-full rounded-md border bg-background p-2 text-sm">
                <option value="vat">VAT</option>
                <option value="tds">TDS</option>
              </select>
            </div>
            <div><Label htmlFor="stat-period">Period (YYYY-MM)</Label><Input id="stat-period" value={period} onChange={(e) => setPeriod(e.target.value)} /></div>
            <div className="flex items-end"><Button onClick={() => generate.mutate()}>Generate draft</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No drafts" description="Generate a VAT or TDS draft summary to get started." />
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Period</TableHead><TableHead className="text-right">Total (BDT)</TableHead><TableHead>Reviewer</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {list.data.map((filing) => (
                  <TableRow key={filing.id}>
                    <TableCell className="font-medium uppercase">{filing.type}</TableCell>
                    <TableCell>{filing.period}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{filing.summary.total}</TableCell>
                    <TableCell>{filing.summary.reviewer}</TableCell>
                    <TableCell><Badge variant="outline">{filing.status}</Badge></TableCell>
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