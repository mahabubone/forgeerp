import { Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface ExchangeRate {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: string;
  effectiveDate: string;
  status: string;
}

export function ExchangeRatesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.orgManage);
  const [fromCurrency, setFromCurrency] = useState('');
  const [toCurrency, setToCurrency] = useState('');
  const [rate, setRate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['finance', 'exchange-rates'],
    queryFn: () => api.get<ExchangeRate[]>('/exchange-rates'),
  });

  const create = useMutation({
    mutationFn: () => api.post<ExchangeRate>('/exchange-rates', { fromCurrency, toCurrency, rate, effectiveDate }),
    onSuccess: async () => {
      setError(null);
      setRate('');
      await queryClient.invalidateQueries({ queryKey: ['finance', 'exchange-rates'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading exchange rates" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  const canSubmit = fromCurrency.trim().length >= 3 && toCurrency.trim().length >= 3 && rate;

  return (
    <div className="space-y-4">
      <PageHeader title="Exchange Rates" description="Base-currency conversion rates for foreign-currency documents." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-5">
            <div>
              <Label htmlFor="fx-from">From</Label>
              <Input id="fx-from" value={fromCurrency} onChange={(e) => setFromCurrency(e.target.value)} placeholder="USD" />
            </div>
            <div>
              <Label htmlFor="fx-to">To</Label>
              <Input id="fx-to" value={toCurrency} onChange={(e) => setToCurrency(e.target.value)} placeholder="BDT" />
            </div>
            <div>
              <Label htmlFor="fx-rate">Rate</Label>
              <Input id="fx-rate" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="2.0" />
            </div>
            <div>
              <Label htmlFor="fx-date">Effective date</Label>
              <Input id="fx-date" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button disabled={!canSubmit} onClick={() => create.mutate()}>Save rate</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No exchange rates" description="Add a rate to enable foreign-currency documents." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Rate</TableHead>
                  <TableHead>Effective</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.fromCurrency}</TableCell>
                    <TableCell>{record.toCurrency}</TableCell>
                    <TableCell className="font-mono text-xs">{record.rate}</TableCell>
                    <TableCell>{new Date(record.effectiveDate).toLocaleDateString()}</TableCell>
                    <TableCell>{record.status}</TableCell>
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