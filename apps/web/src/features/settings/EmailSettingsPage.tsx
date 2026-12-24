import { Alert, Button, Card, CardContent, Input, Label, Switch, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/StateViews';

interface EmailSettings { host: string; port: number; fromAddress: string; secure: boolean }
interface Provider { provider: string; host: string; port: number; secure: boolean; auth: string }
interface Delivery { id: string; toAddress: string; subject: string; status: string; attempts: number; createdAt: string }

export function EmailSettingsPage() {
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('1025');
  const [fromAddress, setFromAddress] = useState('no-reply@forgerp.local');
  const [secure, setSecure] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const settings = useQuery({
    queryKey: ['email', 'settings'],
    queryFn: () => api.get<EmailSettings | null>('/email/settings'),
  });
  const provider = useQuery({
    queryKey: ['email', 'provider'],
    queryFn: () => api.get<Provider>('/email/provider'),
  });
  const deliveries = useQuery({
    queryKey: ['email', 'deliveries'],
    queryFn: () => api.get<Delivery[]>('/email/deliveries'),
  });

  useEffect(() => {
    if (settings.data) {
      setHost(settings.data.host);
      setPort(String(settings.data.port));
      setFromAddress(settings.data.fromAddress);
      setSecure(settings.data.secure);
    }
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () => api.post('/email/settings', { host, port: Number(port), fromAddress, secure }),
    onSuccess: async () => {
      setError(null);
      setMessage('Email settings saved.');
      await queryClient.invalidateQueries({ queryKey: ['email'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const resend = useMutation({
    mutationFn: () => api.post('/auth/email/resend', { email: me?.user.email ?? '' }),
    onSuccess: () => {
      setError(null);
      setMessage('If the address needs verification, a new link has been sent.');
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const test = useMutation({
    mutationFn: () => api.post('/email/test', { to: testTo }),
    onSuccess: async () => {
      setError(null);
      setMessage('Test email sent.');
      await queryClient.invalidateQueries({ queryKey: ['email', 'deliveries'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Email Settings" description="Transactional email provider and delivery history." />
      {provider.data && (
        <Alert variant="info">
          {provider.data.provider === 'demo'
            ? 'Simulated email provider — no external messages are sent in this demo.'
            : `Provider: ${provider.data.provider} (${provider.data.host}:${provider.data.port}), auth ${provider.data.auth}`}
        </Alert>
      )}
      {error && <Alert variant="error">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <Card>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <div><Label htmlFor="mail-host">Host</Label><Input id="mail-host" value={host} onChange={(e) => setHost(e.target.value)} /></div>
          <div><Label htmlFor="mail-port">Port</Label><Input id="mail-port" value={port} onChange={(e) => setPort(e.target.value)} /></div>
          <div className="md:col-span-2"><Label htmlFor="mail-from">From address</Label><Input id="mail-from" value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} /></div>
          <div className="flex items-end gap-2 md:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={secure} onCheckedChange={setSecure} aria-label="Use TLS" />
              Use TLS
            </label>
            <Button disabled={save.isPending} onClick={() => save.mutate()}>Save settings</Button>
          </div>
          <div className="flex items-end gap-2 md:col-span-2">
            <div className="flex-1"><Label htmlFor="mail-test">Test recipient</Label><Input id="mail-test" value={testTo} onChange={(e) => setTestTo(e.target.value)} /></div>
            <Button variant="outline" disabled={!testTo.trim()} onClick={() => test.mutate()}>Send test</Button>
          </div>
          {me?.user.emailVerified === false && (
            <div className="md:col-span-4">
              <Button variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
                Resend verification link
              </Button>
            </div>
          )}
          {settings.data && <p className="text-xs text-muted-foreground md:col-span-4">Configured: {settings.data.host}:{settings.data.port}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Recipient</TableHead><TableHead>Subject</TableHead><TableHead>Status</TableHead><TableHead>Attempts</TableHead></TableRow></TableHeader>
            <TableBody>
              {(deliveries.data ?? []).length === 0 ? (
                <TableRow><TableCell>No deliveries yet.</TableCell></TableRow>
              ) : (deliveries.data ?? []).map((delivery) => (
                <TableRow key={delivery.id}>
                  <TableCell>{delivery.toAddress}</TableCell>
                  <TableCell>{delivery.subject}</TableCell>
                  <TableCell>{delivery.status}</TableCell>
                  <TableCell>{delivery.attempts}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}