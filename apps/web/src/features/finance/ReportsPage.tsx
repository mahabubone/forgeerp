import { Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Account, BalanceSheet, InventoryValuation, LedgerLine, ProfitAndLoss, TrialBalanceRow } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { balanceStatus, reportTitle } from '../../lib/finance';
import { reportFilename } from '../../lib/reporting-ui';

type ReportKey = 'trial-balance' | 'profit-and-loss' | 'balance-sheet' | 'inventory-valuation' | 'general-ledger';

export function ReportsPage() {
  const [report, setReport] = useState<ReportKey>('trial-balance');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const accounts = useQuery({ queryKey: ['finance', 'accounts'], queryFn: () => api.get<Account[]>('/accounts') });

  const queryString = () => {
    const params = new URLSearchParams();
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    const query = params.toString();
    return query ? `?${query}` : '';
  };

  const trialBalance = useQuery({
    queryKey: ['finance', 'report', 'trial-balance', fromDate, toDate],
    queryFn: () => api.get<{ rows: TrialBalanceRow[]; debits: string; credits: string; balanced: boolean }>(`/reports/trial-balance${queryString()}`),
    enabled: report === 'trial-balance',
  });
  const pnl = useQuery({
    queryKey: ['finance', 'report', 'profit-and-loss', fromDate, toDate],
    queryFn: () => api.get<ProfitAndLoss>(`/reports/profit-and-loss${queryString()}`),
    enabled: report === 'profit-and-loss',
  });
  const balanceSheet = useQuery({
    queryKey: ['finance', 'report', 'balance-sheet', toDate],
    queryFn: () => api.get<BalanceSheet>(`/reports/balance-sheet${toDate ? `?asOf=${toDate}` : ''}`),
    enabled: report === 'balance-sheet',
  });
  const valuation = useQuery({
    queryKey: ['finance', 'report', 'inventory-valuation', toDate],
    queryFn: () => api.get<InventoryValuation>(`/reports/inventory-valuation${toDate ? `?asOf=${toDate}` : ''}`),
    enabled: report === 'inventory-valuation',
  });
  const ledger = useQuery({
    queryKey: ['finance', 'report', 'general-ledger', fromDate, toDate],
    queryFn: () => api.get<LedgerLine[]>(`/reports/general-ledger${queryString()}`),
    enabled: report === 'general-ledger',
  });

  if (accounts.isPending) return <LoadingState label="Loading reports" />;
  if (accounts.error) return <ErrorState message={getErrorMessage(accounts.error)} />;

  const accountName = (id: string) => accounts.data.find((account) => account.id === id)?.name ?? id;

  return (
    <div className="space-y-4">
      <PageHeader title="Financial Reports" description="Reports derived from posted journal entries and stock balances." />
      <Card>
        <CardContent className="grid gap-3 md:grid-cols-5">
          <div>
            <Label htmlFor="report-select">Report</Label>
            <Select id="report-select" value={report} onChange={(e) => setReport(e.target.value as ReportKey)}>
              {(['trial-balance', 'profit-and-loss', 'balance-sheet', 'inventory-valuation', 'general-ledger'] as ReportKey[]).map((key) => (
                <option key={key} value={key}>{reportTitle(key)}</option>
              ))}
            </Select>
          </div>
          <div><Label htmlFor="report-from">From</Label><Input id="report-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></div>
          <div><Label htmlFor="report-to">To / as-of</Label><Input id="report-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <h2 className="text-lg font-semibold">{reportTitle(report)}</h2>
          {['general-ledger', 'trial-balance', 'profit-and-loss', 'balance-sheet', 'inventory-valuation'].includes(report) && (
            <Button
              variant="outline"
              onClick={async () => {
                const path = report === 'inventory-valuation' ? '/reports/stock' : '/reports/sales';
                const content = await api.text(path);
                const blob = new Blob([content], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = reportFilename(reportTitle(report));
                anchor.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export CSV
            </Button>
          )}

          {report === 'trial-balance' && trialBalance.data && (
            <>
              <Table>
                <TableHeader><TableRow><TableHead>Account</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead></TableRow></TableHeader>
                <TableBody>
                  {trialBalance.data.rows.map((row) => (
                    <TableRow key={row.accountId}>
                      <TableCell>{accountName(row.accountId)}</TableCell>
                      <TableCell>{row.debit}</TableCell>
                      <TableCell>{row.credit}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="text-sm text-muted-foreground">Debits {trialBalance.data.debits} · Credits {trialBalance.data.credits}</div>
              <Badge variant={trialBalance.data.balanced ? 'success' : 'destructive'}>{balanceStatus(trialBalance.data.balanced)}</Badge>
            </>
          )}

          {report === 'profit-and-loss' && pnl.data && (
            <div className="grid gap-3 md:grid-cols-3">
              <div><div className="text-sm text-muted-foreground">Revenue</div><div className="text-lg font-semibold">{pnl.data.revenue}</div></div>
              <div><div className="text-sm text-muted-foreground">Expenses</div><div className="text-lg font-semibold">{pnl.data.expense}</div></div>
              <div><div className="text-sm text-muted-foreground">Net result</div><div className="text-lg font-semibold">{pnl.data.net}</div></div>
            </div>
          )}

          {report === 'balance-sheet' && balanceSheet.data && (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <div><div className="text-sm text-muted-foreground">Assets</div><div className="text-lg font-semibold">{balanceSheet.data.assets}</div></div>
                <div><div className="text-sm text-muted-foreground">Liabilities</div><div className="text-lg font-semibold">{balanceSheet.data.liabilities}</div></div>
                <div><div className="text-sm text-muted-foreground">Equity</div><div className="text-lg font-semibold">{balanceSheet.data.equity}</div></div>
              </div>
              <Badge variant={balanceSheet.data.balanced ? 'success' : 'destructive'}>{balanceStatus(balanceSheet.data.balanced)}</Badge>
            </>
          )}

          {report === 'inventory-valuation' && valuation.data && (
            <>
              <Table>
                <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Quantity</TableHead><TableHead>Average cost</TableHead><TableHead>Value</TableHead></TableRow></TableHeader>
                <TableBody>
                  {valuation.data.lines.map((line) => (
                    <TableRow key={`${line.productId}-${line.warehouseId}`}>
                      <TableCell>{line.name ?? line.sku}</TableCell>
                      <TableCell>{line.onHand}</TableCell>
                      <TableCell>{line.averageCost}</TableCell>
                      <TableCell>{line.value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="text-sm text-muted-foreground">Total valuation {valuation.data.total}</div>
            </>
          )}

          {report === 'general-ledger' && ledger.data && (
            <Table>
              <TableHeader><TableRow><TableHead>Journal</TableHead><TableHead>Date</TableHead><TableHead>Account</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead></TableRow></TableHeader>
              <TableBody>
                {ledger.data.map((line, index) => (
                  <TableRow key={`${line.journalId}-${index}`}>
                    <TableCell>{line.journalNumber}</TableCell>
                    <TableCell>{new Date(line.postingDate).toLocaleDateString()}</TableCell>
                    <TableCell>{accountName(line.accountId)}</TableCell>
                    <TableCell>{line.debit}</TableCell>
                    <TableCell>{line.credit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {(report === 'trial-balance' && trialBalance.isPending) || (report === 'profit-and-loss' && pnl.isPending) ||
           (report === 'balance-sheet' && balanceSheet.isPending) || (report === 'inventory-valuation' && valuation.isPending) ||
           (report === 'general-ledger' && ledger.isPending) ? <LoadingState label="Running report" /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
