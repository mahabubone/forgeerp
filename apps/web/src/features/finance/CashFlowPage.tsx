import { Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface CashFlow {
  operating: string;
  investing: string;
  financing: string;
  net: string;
}

export function CashFlowPage() {
  const [fromDate, setFromDate] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));

  const statement = useQuery({
    queryKey: ['finance', 'cash-flow', fromDate, toDate],
    queryFn: () => api.get<CashFlow>(`/reports/cash-flow?fromDate=${fromDate}&toDate=${toDate}`),
  });

  if (statement.isPending) return <LoadingState label="Loading cash flow" />;
  if (statement.error) return <ErrorState message={getErrorMessage(statement.error)} />;

  const rows: { label: string; value: string }[] = [
    { label: 'Operating activities', value: statement.data.operating },
    { label: 'Investing activities', value: statement.data.investing },
    { label: 'Financing activities', value: statement.data.financing },
    { label: 'Net change in cash', value: statement.data.net },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Cash Flow" description="Derived from posted journals, classified by activity." />
      <Card>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div>
            <Label htmlFor="cf-from">From</Label>
            <Input id="cf-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="cf-to">To</Label>
            <Input id="cf-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Activity</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.label}>
                  <TableCell className={row.label.startsWith('Net') ? 'font-semibold' : undefined}>{row.label}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{row.value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}