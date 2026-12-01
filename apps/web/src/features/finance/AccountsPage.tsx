import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Account, AccountingPeriod } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useSalesLookups } from '../sales/lookups';

export function AccountsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canManage = hasPermission(PERMISSION.financeManage);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState('Asset');
  const [periodCode, setPeriodCode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const accounts = useQuery({ queryKey: ['finance', 'accounts'], queryFn: () => api.get<Account[]>('/accounts') });
  const periods = useQuery({ queryKey: ['finance', 'periods'], queryFn: () => api.get<AccountingPeriod[]>('/accounting-periods') });

  const createAccount = useMutation({
    mutationFn: () => api.post('/accounts', { code, name, accountType }),
    onSuccess: async () => {
      setCode(''); setName(''); setError(null);
      await queryClient.invalidateQueries({ queryKey: ['finance', 'accounts'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const createPeriod = useMutation({
    mutationFn: () => api.post('/accounting-periods', { code: periodCode, startDate, endDate }),
    onSuccess: async () => {
      setPeriodCode(''); setStartDate(''); setEndDate(''); setError(null);
      await queryClient.invalidateQueries({ queryKey: ['finance', 'periods'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const periodAction = useMutation({
    mutationFn: ({ id, path }: { id: string; path: string }) => api.post(`/accounting-periods/${id}/${path}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['finance', 'periods'] }),
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (accounts.isPending || periods.isPending || lookups.isLoading) return <LoadingState label="Loading finance configuration" />;
  if (accounts.error) return <ErrorState message={getErrorMessage(accounts.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Chart of Accounts" description="Maintain accounts and accounting periods." />
      {error && <Alert variant="error">{error}</Alert>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div><Label htmlFor="acc-code">Code</Label><Input id="acc-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div><Label htmlFor="acc-name">Name</Label><Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div>
              <Label htmlFor="acc-type">Type</Label>
              <Select id="acc-type" value={accountType} onChange={(e) => setAccountType(e.target.value)}>
                {['Asset', 'Liability', 'Equity', 'Revenue', 'Expense'].map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </Select>
            </div>
            <div className="flex items-end"><Button disabled={!code || !name} onClick={() => createAccount.mutate()}>Create account</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {accounts.data?.map((account) => (
                <TableRow key={account.id}>
                  <TableCell className="font-medium">{account.code}</TableCell>
                  <TableCell>{account.name}</TableCell>
                  <TableCell>{account.accountType}</TableCell>
                  <TableCell><Badge variant={account.status === 'active' ? 'success' : 'secondary'}>{account.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PageHeader title="Accounting Periods" description="Accounting periods control ordinary posting." />
      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div><Label htmlFor="per-code">Code</Label><Input id="per-code" value={periodCode} onChange={(e) => setPeriodCode(e.target.value)} /></div>
            <div><Label htmlFor="per-start">Start</Label><Input id="per-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div><Label htmlFor="per-end">End</Label><Input id="per-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
            <div className="flex items-end"><Button disabled={!periodCode || !startDate || !endDate} onClick={() => createPeriod.mutate()}>Create period</Button></div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Start</TableHead><TableHead>End</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {periods.data?.map((period) => (
                <TableRow key={period.id}>
                  <TableCell className="font-medium">{period.code}</TableCell>
                  <TableCell>{new Date(period.startDate).toLocaleDateString()}</TableCell>
                  <TableCell>{new Date(period.endDate).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant={period.status === 'OPEN' ? 'success' : 'warning'}>{period.status}</Badge></TableCell>
                  <TableCell>
                    {canManage && (
                      <Button size="sm" variant="outline" onClick={() => periodAction.mutate({
                        id: period.id,
                        path: period.status === 'OPEN' ? 'close' : 'reopen',
                      })}>
                        {period.status === 'OPEN' ? 'Close' : 'Reopen'}
                      </Button>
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
