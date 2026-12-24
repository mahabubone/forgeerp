import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Label,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@forgerp/ui';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface ProviderInfo {
  provider: string;
  paymentProvider?: string;
  smsProvider?: string;
  demoMode: boolean;
  simulated: boolean;
  notice: string;
  messaging: { email: string; sms: string };
}
interface PaymentRequest {
  id: string;
  invoiceId: string;
  amount: string;
  currency: string;
  status: string;
  scenario: string;
  provider: string;
  providerReference: string;
  checkoutUrl: string | null;
  idempotencyKey: string;
  receiptId: string | null;
  journalId: string | null;
  createdAt: string;
}
interface SmsDelivery {
  id: string;
  provider: string;
  recipient: string;
  template: string;
  message: string;
  status: string;
  providerReference: string | null;
  attempts: number;
  lastError: string | null;
  createdAt: string;
}
interface IntegrationEvent {
  id: string;
  eventId: string;
  provider: string;
  providerReference: string;
  eventType: string;
  signatureValid: boolean;
  processingStatus: string;
  attempts: number;
  payload: Record<string, string>;
  result: string;
  createdAt: string;
}
interface Invoice {
  id: string;
  number: string;
  total: string;
  outstanding: string;
  currency: string;
}

const SIMULATION_NOTICE = 'SIMULATED PAYMENT — NO REAL MONEY MOVES';

function requestVariant(status: string): 'success' | 'warning' | 'destructive' | 'secondary' | 'info' {
  if (status === 'SUCCEEDED') return 'success';
  if (status === 'AWAITING_CONFIRMATION' || status === 'PENDING') return 'warning';
  if (status === 'FAILED' || status === 'TIMED_OUT') return 'destructive';
  return 'secondary';
}

export function IntegrationLabPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canControl = hasPermission('finance.post');
  const [statusFilter, setStatusFilter] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [amount, setAmount] = useState('');
  const [scenario, setScenario] = useState<'success' | 'pending' | 'failure' | 'timeout'>('success');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replayTarget, setReplayTarget] = useState<IntegrationEvent | null>(null);

  const providers = useQuery({
    queryKey: ['integrations', 'providers'],
    queryFn: () => api.get<ProviderInfo>('/integrations/providers'),
  });
  const requests = useQuery({
    queryKey: ['integrations', 'requests', statusFilter],
    queryFn: () =>
      api.get<PaymentRequest[]>(`/integrations/payment-requests${statusFilter ? `?status=${statusFilter}` : ''}`),
  });
  const events = useQuery({
    queryKey: ['integrations', 'events'],
    queryFn: () => api.get<IntegrationEvent[]>('/integrations/events'),
  });
  const invoices = useQuery({
    queryKey: ['integrations', 'invoices'],
    queryFn: () => api.get<Invoice[]>('/integrations/invoices'),
    enabled: canControl,
  });
  const smsDeliveries = useQuery({
    queryKey: ['integrations', 'sms'],
    queryFn: () => api.get<SmsDelivery[]>('/integrations/sms'),
  });
  const activeProvider = providers.data?.paymentProvider ?? providers.data?.provider ?? 'mock_payment';
  const isHostedCheckout = activeProvider === 'paystation_sim';

  const create = useMutation({
    mutationFn: () =>
      api.post<PaymentRequest>('/integrations/payment-requests', {
        invoiceId,
        amount,
        currency: invoices.data?.find((inv) => inv.id === invoiceId)?.currency ?? 'BDT',
        scenario: isHostedCheckout ? 'hosted' : scenario,
        idempotencyKey: `web-${crypto.randomUUID()}`,
      }),
    onSuccess: async (created) => {
      setError(null);
      setCheckoutUrl(created?.checkoutUrl ?? null);
      setFeedback(
        isHostedCheckout
          ? created?.checkoutUrl
            ? 'Simulated checkout link created. Complete the payment on the PayStation simulator; the callback verifies and settles exactly once.'
            : `Simulated payment request ${created?.status ?? 'processed'}.`
          : 'Simulated payment request processed. Verify the receipt and event below.',
      );
      await queryClient.invalidateQueries({ queryKey: ['integrations'] });
      await queryClient.invalidateQueries();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const confirm = useMutation({
    mutationFn: (id: string) => api.post(`/integrations/requests/${id}/confirm`),
    onSuccess: async () => {
      setError(null);
      setFeedback('Signed confirmation accepted and settled once.');
      await queryClient.invalidateQueries({ queryKey: ['integrations'] });
      await queryClient.invalidateQueries();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const replay = useMutation({
    mutationFn: (id: string) => api.post(`/integrations/events/${id}/replay`),
    onSuccess: async () => {
      setReplayTarget(null);
      setError(null);
      setFeedback('Event replay processed through the same signature and state validation.');
      await queryClient.invalidateQueries({ queryKey: ['integrations'] });
      await queryClient.invalidateQueries();
    },
    onError: (err) => {
      setReplayTarget(null);
      setError(getErrorMessage(err));
    },
  });

  if (providers.isPending || requests.isPending || events.isPending) {
    return <LoadingState label="Loading Integration Lab" />;
  }
  if (providers.error || requests.error || events.error) {
    return (
      <ErrorState
        message={getErrorMessage(providers.error ?? requests.error ?? events.error)}
        onRetry={() => {
          void providers.refetch();
          void requests.refetch();
          void events.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Integration Lab"
        description="Inspect simulated payment requests, callback validation and idempotent settlement."
      />
      <Alert variant="warning" title={SIMULATION_NOTICE}>
        Payment and SMS records below are simulated — no real money moves and no real SMS is sent. ForgeERP never
        collects card data; hosted checkout runs on the ESS simulator when enabled.
      </Alert>
      {error ? <Alert variant="error">{error}</Alert> : null}
      {feedback ? (
        <Alert variant="success" title="Simulation result">
          {feedback}
          {checkoutUrl ? (
            <>
              {' '}
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline hover:no-underline"
              >
                Open simulated PayStation checkout →
              </a>
            </>
          ) : null}
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Provider status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <Badge variant="success">
                {isHostedCheckout ? 'Cloud simulator active' : 'Mock mode active'}
              </Badge>
              <span className="font-mono">{providers.data?.provider}</span>
            </div>
            <p>Demo guard: {providers.data?.demoMode ? 'enabled' : 'local development'}</p>
            <p>Email delivery: {providers.data?.messaging.email} · SMS: {providers.data?.messaging.sms}</p>
            {providers.data?.messaging.email === 'smtp' ? (
              <p>Brevo SMTP handles real transactional email; demo and invalid recipients stay simulated.</p>
            ) : null}
            {isHostedCheckout ? (
              <p>PayStation simulator hosted checkout; callback verifies transaction status before settlement.</p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Payment requests</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{requests.data?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {(requests.data ?? []).filter((r) => r.status === 'SUCCEEDED').length} settled ·{' '}
              {(requests.data ?? []).filter((r) => r.status === 'AWAITING_CONFIRMATION').length} awaiting confirmation
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Inbound events</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{events.data?.length ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {(events.data ?? []).filter((e) => e.processingStatus === 'ACCEPTED').length} accepted ·{' '}
              {(events.data ?? []).filter((e) => !e.signatureValid).length} failed validation
            </p>
          </CardContent>
        </Card>
      </div>

      {canControl ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Scenario controls (Demo Administrator)</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label htmlFor="lab-invoice">Posted invoice</Label>
              <Select
                id="lab-invoice"
                value={invoiceId}
                onChange={(e) => {
                  setInvoiceId(e.target.value);
                  const selected = invoices.data?.find((inv) => inv.id === e.target.value);
                  if (selected) setAmount(selected.outstanding);
                }}
              >
                <option value="">Select invoice…</option>
                {(invoices.data ?? []).map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.number} · {invoice.outstanding} {invoice.currency}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lab-amount">Amount</Label>
              <Input id="lab-amount" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="450" />
            </div>
            {isHostedCheckout ? (
              <div className="space-y-1.5 lg:col-span-2">
                <Label>Provider flow</Label>
                <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  PayStation hosted checkout simulator (cloud mock). The payment link opens on the simulator;
                  the callback token and status-v2 verification settle the invoice exactly once.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="lab-scenario">Scenario</Label>
                <Select
                  id="lab-scenario"
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as typeof scenario)}
                >
                  <option value="success">Success (signed callback)</option>
                  <option value="pending">Pending / delayed confirmation</option>
                  <option value="failure">Failure / decline</option>
                  <option value="timeout">Gateway timeout</option>
                </Select>
              </div>
            )}
            <div className="flex items-end">
              <Button
                disabled={!invoiceId || !amount || create.isPending}
                onClick={() => create.mutate()}
              >
                {create.isPending ? 'Processing…' : isHostedCheckout ? 'Create checkout link' : 'Run scenario'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground lg:col-span-1">
              {isHostedCheckout
                ? 'Server-side credentials stay in environment secrets; no card data enters ForgeERP.'
                : 'Idempotency keys and signed callbacks are generated server-side.'}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
          <CardTitle className="text-sm">Payment transactions</CardTitle>
          <div className="w-44">
            <Label htmlFor="lab-filter" className="sr-only">Filter by status</Label>
            <Select id="lab-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {['PENDING', 'AWAITING_CONFIRMATION', 'SUCCEEDED', 'FAILED', 'TIMED_OUT'].map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {(requests.data ?? []).length === 0 ? (
            <div className="p-4">
              <EmptyState title="No payment requests" description="Run a scenario above to inspect a simulated transaction." />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Provider reference</TableHead>
                  <TableHead>Scenario</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Receipt / Journal</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(requests.data ?? []).map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">
                      <div>{item.providerReference.slice(0, 22)}…</div>
                      <div className="text-[10px] text-muted-foreground">{item.provider ?? 'mock_payment'}</div>
                    </TableCell>
                    <TableCell className="text-xs">{item.scenario}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{item.amount} {item.currency}</TableCell>
                    <TableCell><Badge variant={requestVariant(item.status)}>{item.status}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.receiptId ? `${item.receiptId.slice(0, 8)}… / ${item.journalId?.slice(0, 8)}…` : '—'}
                    </TableCell>
                    <TableCell>
                      {canControl && item.status === 'PENDING' && item.checkoutUrl ? (
                        <a
                          href={item.checkoutUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-primary underline hover:no-underline"
                        >
                          Open checkout ↗
                        </a>
                      ) : canControl && item.status === 'AWAITING_CONFIRMATION' ? (
                        <Button size="sm" variant="outline" disabled={confirm.isPending} onClick={() => confirm.mutate(item.id)}>
                          Send signed confirmation
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Inbound callback / event inbox</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {(events.data ?? []).length === 0 ? (
            <div className="p-4">
              <EmptyState title="No events yet" description="Signed callback results are recorded here with validation and idempotency outcomes." />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Validation</TableHead>
                  <TableHead>Processing</TableHead>
                  <TableHead>Sanitized payload</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(events.data ?? []).map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className="font-mono text-xs">{event.eventId.slice(0, 18)}…</TableCell>
                    <TableCell className="text-xs">{event.eventType}</TableCell>
                    <TableCell>
                      <Badge variant={event.signatureValid ? 'success' : 'destructive'}>
                        {event.signatureValid ? 'valid' : 'invalid'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">{event.processingStatus}</TableCell>
                    <TableCell className="max-w-xs truncate font-mono text-[11px] text-muted-foreground" title={event.result}>
                      {event.result} · {event.payload.amount ?? '—'} {event.payload.currency ?? ''}
                    </TableCell>
                    <TableCell>
                      {canControl &&
                      event.provider === 'mock_payment' &&
                      event.processingStatus !== 'ACCEPTED' &&
                      event.signatureValid ? (
                        <Button size="sm" variant="outline" onClick={() => setReplayTarget(event)}>
                          Replay
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Simulated SMS delivery log</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {(smsDeliveries.data ?? []).length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No simulated SMS yet"
                description="A fictional receipt SMS is recorded here after a simulated invoice payment settles when SMS_PROVIDER is configured."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Provider reference</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(smsDeliveries.data ?? []).map((delivery) => (
                  <TableRow key={delivery.id}>
                    <TableCell className="font-mono text-xs">{delivery.recipient}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs" title={delivery.message}>
                      {delivery.message}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{delivery.provider}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          delivery.status === 'SENT'
                            ? 'success'
                            : delivery.status === 'FAILED'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {delivery.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{delivery.providerReference ?? '—'}</TableCell>
                    <TableCell className="text-right font-mono text-xs">{delivery.attempts}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={replayTarget !== null}
        onOpenChange={(open) => {
          if (!open) setReplayTarget(null);
        }}
        title="Replay integration event"
        description="The event will be re-signed and reprocessed through the same signature, state and idempotency checks."
        footer={
          <>
            <Button variant="outline" onClick={() => setReplayTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={replay.isPending}
              onClick={() => replayTarget && replay.mutate(replayTarget.id)}
            >
              Replay event
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          Event <code className="font-mono">{replayTarget?.eventId}</code> ({replayTarget?.processingStatus}) will not bypass validation.
        </p>
      </Dialog>
    </div>
  );
}
