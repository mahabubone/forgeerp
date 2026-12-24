import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Select } from '@forgerp/ui';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PublicShell } from './PublicShell';
import { DEMO_ROLES } from './content';

interface DemoStartResponse {
  workspaceId: string;
  organizationName: string;
  role: string;
  expiresAt: string;
  notice: string;
}

interface DemoSessionInfo {
  workspaceId: string;
  role: string;
  expiresAt: string;
  presets: Array<{ id: string; label: string; description: string }>;
  status: string;
  notice: string;
}

const SCENARIO = [
  'Open Purchase Orders → create a PO, submit/approve it, then post a Goods Receipt.',
  'Open Inventory → Stock Overview and Stock Movements to verify on-hand, available and the source reference.',
  'Open Manufacturing → Work Orders to issue materials and record finished output.',
  'Open Sales → Sales Orders to confirm, deliver and invoice.',
  'Open Finance → Invoices & Payments, start a simulated payment, then inspect Integration Lab events.',
  'Open Finance → Reports and Audit History to trace totals back to posted journals.',
];

export function DemoPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated, refetchMe } = useAuth();
  const [role, setRole] = useState<string>('admin');
  const [error, setError] = useState<string | null>(null);

  const status = useQuery({
    queryKey: ['demo', 'public-status'],
    queryFn: () => api.get<{ notice: string; ttlMinutes: number; presets: Array<{ id: string }> }>('/demo/status'),
  });

  const session = useQuery<DemoSessionInfo | null>({
    queryKey: ['demo', 'session'],
    queryFn: async () => {
      try {
        return await api.get<DemoSessionInfo>('/demo/session');
      } catch (err) {
        if (err && typeof err === 'object' && 'status' in err && err.status === 403) return null;
        throw err;
      }
    },
    enabled: isAuthenticated,
    retry: false,
  });

  const start = useMutation({
    mutationFn: () => api.post<DemoStartResponse>('/demo/start', { role }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries();
      refetchMe();
      await navigate({ to: '/' });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const switchRole = useMutation({
    mutationFn: (nextRole: string) => api.post<DemoSessionInfo>('/demo/role', { role: nextRole }),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries();
      refetchMe();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const end = useMutation({
    mutationFn: () => api.post('/demo/end'),
    onSuccess: async () => {
      setError(null);
      queryClient.setQueryData<DemoSessionInfo | null>(['demo', 'session'], null);
      await queryClient.invalidateQueries();
      refetchMe();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-start">
          <div className="space-y-5">
            <Badge variant="warning">Portfolio demo — fictional data</Badge>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Explore ForgeERP in an isolated workspace
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Start a private, time-limited Northstar Furniture Works workspace without creating an account.
              Your workspace is seeded with realistic fictional records and isolated from other visitors.
              Choose a role preset to see how permissions shape the experience.
            </p>
            <Alert variant="warning" title="SIMULATED PAYMENT — NO REAL MONEY MOVES">
              {status.data?.notice ?? 'Portfolio demo — fictional data; no real transactions or messages.'}
              {' '}No real payment, SMS or email provider is contacted, and no payment credentials are collected.
            </Alert>

            {error ? <Alert variant="error">{error}</Alert> : null}

            {session.data ? (
              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Your active demo session</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    Role: <strong className="text-foreground">{session.data.role}</strong> · Expires:{' '}
                    {new Date(session.data.expiresAt).toLocaleTimeString()} · Workspace:{' '}
                    <code className="font-mono">{session.data.workspaceId.slice(0, 8)}</code>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {session.data.presets.map((preset) => (
                      <Button
                        key={preset.id}
                        variant={session.data?.role === preset.id ? 'default' : 'outline'}
                        size="sm"
                        disabled={switchRole.isPending}
                        onClick={() => switchRole.mutate(preset.id)}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <Button onClick={() => void navigate({ to: '/' })}>Open ERP application →</Button>
                    <Button variant="outline" disabled={end.isPending} onClick={() => end.mutate()}>
                      End demo session
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Start an interactive demo</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <label htmlFor="demo-role" className="text-xs font-semibold">Starting role preset</label>
                    <Select
                      id="demo-role"
                      value={role}
                      onChange={(event) => setRole(event.target.value)}
                    >
                      {DEMO_ROLES.map((preset) => (
                        <option key={preset.id} value={preset.id}>{preset.label}</option>
                      ))}
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      {DEMO_ROLES.find((preset) => preset.id === role)?.access}
                    </p>
                  </div>
                  <Button
                    size="md"
                    disabled={start.isPending}
                    onClick={() => start.mutate()}
                    className="w-full"
                  >
                    {start.isPending ? 'Provisioning workspace…' : 'Start interactive demo →'}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Sessions expire after {status.data?.ttlMinutes ?? 60} minutes. Rate-limited and capacity-capped.
                    Developers can also <a href="/login" className="text-primary underline hover:no-underline">sign in with a local account</a>.
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-5">
            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">A 10-minute walkthrough</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-3 text-xs leading-relaxed text-muted-foreground">
                  {SCENARIO.map((step, index) => (
                    <li key={step} className="flex gap-3">
                      <span className="font-mono font-semibold text-brand">{index + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            <Card className="border-border">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Role presets</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {DEMO_ROLES.map((preset) => (
                    <div key={preset.id} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-semibold">{preset.label}</p>
                      <p className="text-xs text-muted-foreground">{preset.access}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
