import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { formatMoney } from '../../lib/catalog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Evidence {
  type: string;
  period: string;
  total: string;
  currency: string;
  reconciles: boolean;
  lines: Array<{ journalId: string; postingDate: string; debit: string; credit: string }>;
}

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
  const canReview = hasPermission(PERMISSION.statReview);
  const [type, setType] = useState('vat');
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['stat', 'filings'],
    queryFn: () => api.get<Filing[]>('/statutory-filings'),
  });
  const evidence = useQuery({
    queryKey: ['stat', 'evidence', selected],
    queryFn: () => api.get<Evidence>(`/statutory-filings/${selected}/evidence`),
    enabled: Boolean(selected),
  });
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'REVIEWED' | 'DRAFT' }) =>
      api.post(`/statutory-filings/${id}/review`, { decision }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['stat'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const generate = useMutation({
    mutationFn: () => api.post<Filing>('/statutory-filings/generate', { type, period }),
    onSuccess: async () => { setError(null); await queryClient.invalidateQueries({ queryKey: ['stat', 'filings'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  async function download(id: string) {
    try {
      const csv = await api.text(`/statutory-filings/${id}/export`);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `statutory-working-paper-${id}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  if (list.isPending) return <LoadingState label="Loading drafts" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Statutory Drafts" description="Bangladesh VAT and TDS draft summaries from posted journals." />
      <Alert>
        Draft working papers only. Review records are internal and do not authorize any filing.
        The product does not claim statutory compliance and does not submit returns.
      </Alert>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div>
              <Label htmlFor="stat-type">Type</Label>
              <Select id="stat-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="vat">VAT</option>
                <option value="tds">TDS</option>
              </Select>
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
              <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Period</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Reviewer</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
              <TableBody>
                {list.data.map((filing) => (
                  <TableRow key={filing.id}>
                    <TableCell className="font-medium uppercase">{filing.type}</TableCell>
                    <TableCell>{filing.period}</TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {formatMoney(filing.summary.total, filing.summary.currency)}
                    </TableCell>
                    <TableCell>{filing.summary.reviewer}</TableCell>
                    <TableCell><Badge variant="outline">{filing.status}</Badge></TableCell>
                    <TableCell className="space-x-2">
                      <Button variant="outline" size="sm" onClick={() => setSelected(filing.id)}>Evidence</Button>
                      <Button variant="outline" size="sm" onClick={() => void download(filing.id)}>CSV</Button>
                      {canReview && filing.status === 'DRAFT' && (
                        <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: filing.id, decision: 'REVIEWED' })}>
                          Review
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selected && evidence.data && (
        <Card>
          <CardContent className="space-y-2">
            <p className="text-sm font-medium">
              Evidence for {evidence.data.type} {evidence.data.period} — {evidence.data.lines.length} source lines
            </p>
            <Alert variant={evidence.data.reconciles ? 'success' : 'error'}>
              {evidence.data.reconciles
                ? `Reconciled to ${evidence.data.total} ${evidence.data.currency}`
                : 'Evidence does not reconcile to the draft total.'}
            </Alert>
            <Table>
              <TableHeader><TableRow><TableHead>Journal</TableHead><TableHead>Posted</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead></TableRow></TableHeader>
              <TableBody>
                {evidence.data.lines.map((line) => (
                  <TableRow key={`${line.journalId}-${line.postingDate}`}>
                    <TableCell className="font-mono text-xs">{line.journalId}</TableCell>
                    <TableCell>{line.postingDate.slice(0, 10)}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{line.debit}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{line.credit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}