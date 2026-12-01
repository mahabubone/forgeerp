import { Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface ReconciliationLine {
  id: string;
  description: string;
  amount: string;
  journalId: string | null;
}
interface Reconciliation {
  id: string;
  cashBankAccountId: string;
  statementBalance: string;
  difference: string;
  status: string;
  lines?: ReconciliationLine[];
}
interface CashAccount {
  id: string;
  code: string;
  name: string;
}

export function ReconciliationsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.financeManage);
  const [cashBankAccountId, setCashBankAccountId] = useState('');
  const [statementBalance, setStatementBalance] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [lineAmount, setLineAmount] = useState('');
  const [lineDescription, setLineDescription] = useState('');
  const [matchJournalId, setMatchJournalId] = useState('');
  const [importText, setImportText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['finance', 'reconciliations'],
    queryFn: () => api.get<Reconciliation[]>('/reconciliations'),
  });
  const accounts = useQuery({
    queryKey: ['finance', 'cash-bank-accounts'],
    queryFn: () => api.get<CashAccount[]>('/cash-bank-accounts'),
  });
  const detail = useQuery({
    queryKey: ['finance', 'reconciliation', selectedId],
    queryFn: () => api.get<Reconciliation>(`/reconciliations/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const create = useMutation({
    mutationFn: () => api.post<Reconciliation>('/reconciliations', { cashBankAccountId, statementBalance }),
    onSuccess: async () => {
      setError(null);
      setStatementBalance('');
      await queryClient.invalidateQueries({ queryKey: ['finance', 'reconciliations'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const addLine = useMutation({
    mutationFn: () => api.post<Reconciliation>(`/reconciliations/${selectedId}/lines`, {
      lineDate: new Date().toISOString().slice(0, 10),
      description: lineDescription,
      amount: lineAmount,
    }),
    onSuccess: async () => {
      setLineAmount('');
      setLineDescription('');
      await queryClient.invalidateQueries({ queryKey: ['finance', 'reconciliation', selectedId] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const match = useMutation({
    mutationFn: (lineId: string) => api.post<Reconciliation>(`/reconciliations/${selectedId}/lines/${lineId}/match`, { journalId: matchJournalId }),
    onSuccess: async () => {
      setMatchJournalId('');
      await queryClient.invalidateQueries({ queryKey: ['finance', 'reconciliation', selectedId] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const importLines = useMutation({
    mutationFn: () => api.post<{ imported: number; errors: string[] }>(`/reconciliations/${selectedId}/import`, { text: importText }),
    onSuccess: async () => {
      setImportText('');
      await queryClient.invalidateQueries({ queryKey: ['finance', 'reconciliation', selectedId] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || accounts.isPending) return <LoadingState label="Loading reconciliations" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  const canSubmit = cashBankAccountId && statementBalance;

  return (
    <div className="space-y-4">
      <PageHeader title="Bank Reconciliations" description="Match statement lines to posted transactions." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="rec-account">Cash/bank account</Label>
              <Select id="rec-account" value={cashBankAccountId} onChange={(e) => setCashBankAccountId(e.target.value)}>
                <option value="">Select account</option>
                {(accounts.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="rec-balance">Statement balance</Label>
              <Input id="rec-balance" value={statementBalance} onChange={(e) => setStatementBalance(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button disabled={!canSubmit} onClick={() => create.mutate()}>Create reconciliation</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No reconciliations" description="Create a reconciliation to match a statement." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Account</TableHead>
                  <TableHead>Statement balance</TableHead>
                  <TableHead>Difference</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">
                      {accounts.data?.find((a) => a.id === record.cashBankAccountId)?.code ?? record.cashBankAccountId}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{record.statementBalance}</TableCell>
                    <TableCell className="font-mono text-xs">{record.difference}</TableCell>
                    <TableCell><Badge variant={record.status === 'RECONCILED' ? 'success' : 'outline'}>{record.status}</Badge></TableCell>
                    <TableCell><Button size="sm" variant="outline" onClick={() => setSelectedId(record.id)}>Open</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {selectedId && detail.data && (
        <Card>
          <CardContent className="space-y-3">
            <h3 className="text-sm font-semibold">Statement lines</h3>
            {canManage && detail.data.status !== 'RECONCILED' && (
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label htmlFor="rec-line-desc">Description</Label>
                  <Input id="rec-line-desc" value={lineDescription} onChange={(e) => setLineDescription(e.target.value)} />
                </div>
                <div>
                  <Label htmlFor="rec-line-amount">Amount</Label>
                  <Input id="rec-line-amount" value={lineAmount} onChange={(e) => setLineAmount(e.target.value)} />
                </div>
                <div className="flex items-end">
                  <Button disabled={!lineDescription || !lineAmount} onClick={() => addLine.mutate()}>Add line</Button>
                </div>
                <div>
                  <Label htmlFor="rec-match-journal">Match journal id</Label>
                  <Input id="rec-match-journal" value={matchJournalId} onChange={(e) => setMatchJournalId(e.target.value)} />
                </div>
              </div>
            )}
            {canManage && detail.data.status !== 'RECONCILED' && (
              <div className="space-y-2">
                <Label htmlFor="rec-import">Import statement (CSV: date,description,amount)</Label>
                <textarea
                  id="rec-import"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={4}
                  className="w-full rounded-md border bg-background p-2 font-mono text-xs"
                  placeholder={'date,description,amount\n2026-11-01,Receipt,600'}
                />
                <div className="flex items-center gap-2">
                  <Button disabled={!importText.trim()} onClick={() => importLines.mutate()}>Import lines</Button>
                  {importLines.data && (
                    <span className="text-xs text-muted-foreground">
                      Imported {importLines.data.imported}; {importLines.data.errors.length} error(s)
                    </span>
                  )}
                </div>
              </div>
            )}
            {(detail.data.lines ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No statement lines yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Matched</TableHead>
                    {canManage && detail.data.status !== 'RECONCILED' && <TableHead />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(detail.data.lines ?? []).map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>{line.description}</TableCell>
                      <TableCell className="font-mono text-xs">{line.amount}</TableCell>
                      <TableCell>{line.journalId ? 'Yes' : 'No'}</TableCell>
                      {canManage && detail.data.status !== 'RECONCILED' && (
                        <TableCell>
                          {!line.journalId && matchJournalId && (
                            <Button size="sm" onClick={() => match.mutate(line.id)}>Match</Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}