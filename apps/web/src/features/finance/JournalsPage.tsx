import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Journal } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { journalTotals } from '../../lib/finance';

export function JournalsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canPost = hasPermission(PERMISSION.financePost);
  const canReverse = hasPermission(PERMISSION.financeReverse);
  const [postingDate, setPostingDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [debitAccount, setDebitAccount] = useState('');
  const [creditAccount, setCreditAccount] = useState('');
  const [amount, setAmount] = useState('');
  const [selected, setSelected] = useState<Journal | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const accounts = useQuery({ queryKey: ['finance', 'accounts'], queryFn: () => api.get<Array<{ id: string; code: string; name: string }>>('/accounts') });
  const list = useQuery({ queryKey: ['finance', 'journals'], queryFn: () => api.get<Journal[]>('/journals') });
  const detail = useQuery({
    queryKey: ['finance', 'journal', selected?.id],
    queryFn: () => api.get<Journal>(`/journals/${selected!.id}`),
    enabled: selected !== null,
  });

  const create = useMutation({
    mutationFn: () => api.post<Journal>('/journals', {
      postingDate,
      description: description || undefined,
      lines: [
        { accountId: debitAccount, debit: amount, credit: '0' },
        { accountId: creditAccount, debit: '0', credit: amount },
      ],
    }),
    onSuccess: async () => {
      setAmount(''); setDescription(''); setError(null);
      await queryClient.invalidateQueries({ queryKey: ['finance', 'journals'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const action = useMutation({
    mutationFn: ({ id, path, body }: { id: string; path: string; body?: unknown }) => api.post(`/journals/${id}/${path}`, body),
    onSuccess: async () => {
      setReason(''); setError(null);
      await queryClient.invalidateQueries({ queryKey: ['finance', 'journals'] });
      if (selected) await queryClient.invalidateQueries({ queryKey: ['finance', 'journal', selected.id] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending || accounts.isPending) return <LoadingState label="Loading journals" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  const totals = detail.data?.lines ? journalTotals(detail.data.lines) : null;

  return (
    <div className="space-y-4">
      <PageHeader title="Journal Entries" description="Record, post and reverse balanced double-entry journals." />
      {error && <Alert variant="error">{error}</Alert>}

      {canPost && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-5">
            <div><Label htmlFor="je-date">Posting date</Label><Input id="je-date" type="date" value={postingDate} onChange={(e) => setPostingDate(e.target.value)} /></div>
            <div>
              <Label htmlFor="je-debit">Debit account</Label>
              <Select id="je-debit" value={debitAccount} onChange={(e) => setDebitAccount(e.target.value)}>
                <option value="">Select account</option>
                {accounts.data?.map((account) => <option key={account.id} value={account.id}>{account.code} — {account.name}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="je-credit">Credit account</Label>
              <Select id="je-credit" value={creditAccount} onChange={(e) => setCreditAccount(e.target.value)}>
                <option value="">Select account</option>
                {accounts.data?.map((account) => <option key={account.id} value={account.id}>{account.code} — {account.name}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="je-amount">Amount</Label><Input id="je-amount" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="flex items-end"><Button disabled={!debitAccount || !creditAccount || !amount || create.isPending} onClick={() => create.mutate()}>Create draft</Button></div>
            <div className="md:col-span-5"><Label htmlFor="je-description">Description</Label><Input id="je-description" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Date</TableHead><TableHead>Description</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.data.map((journal) => (
                <TableRow key={journal.id} className="cursor-pointer" onClick={() => setSelected(journal)}>
                  <TableCell className="font-medium">{journal.number}</TableCell>
                  <TableCell>{new Date(journal.postingDate).toLocaleDateString()}</TableCell>
                  <TableCell>{journal.description ?? '—'}</TableCell>
                  <TableCell><Badge variant={journal.status === 'POSTED' ? 'success' : journal.status === 'DRAFT' ? 'outline' : 'secondary'}>{journal.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {selected && detail.data && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Journal</div>
                <div className="text-lg font-semibold">{detail.data.number}</div>
              </div>
              <Badge variant={detail.data.status === 'POSTED' ? 'success' : 'outline'}>{detail.data.status}</Badge>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Account</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead></TableRow></TableHeader>
              <TableBody>
                {(detail.data.lines ?? []).map((line) => (
                  <TableRow key={line.id}>
                    <TableCell>{accounts.data?.find((account) => account.id === line.accountId)?.code ?? line.accountId}</TableCell>
                    <TableCell>{line.debit}</TableCell>
                    <TableCell>{line.credit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {totals && (
              <div className="text-sm text-muted-foreground">Debits {totals.debits} · Credits {totals.credits} · {totals.balanced ? 'Balanced' : 'Not balanced'}</div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              {canPost && detail.data.status === 'DRAFT' && (
                <Button onClick={() => action.mutate({ id: detail.data!.id, path: 'post' })}>Post journal</Button>
              )}
              {canReverse && detail.data.status === 'POSTED' && !detail.data.reversalOfId && (
                <>
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reversal reason" className="max-w-xs" />
                  <Button variant="outline" disabled={!reason} onClick={() => action.mutate({
                    id: detail.data!.id, path: 'reverse', body: { reason },
                  })}>Reverse</Button>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
