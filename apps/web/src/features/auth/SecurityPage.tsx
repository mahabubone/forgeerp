import { Alert, Badge, Button, Card, CardContent, Input, Label } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { PageHeader } from '../../components/StateViews';

interface MfaStatus { enabled: boolean }
interface EnrollResult { secret: string; otpauthUri: string }
interface VerifyResult { recoveryCodes: string[] }

export function SecurityPage() {
  const queryClient = useQueryClient();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrollment, setEnrollment] = useState<EnrollResult | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const status = useQuery({ queryKey: ['auth', 'mfa-status'], queryFn: () => api.get<MfaStatus>('/auth/mfa/status') });

  const change = useMutation({
    mutationFn: () => api.post('/auth/password/change', { currentPassword, newPassword }),
    onSuccess: () => { setMessage('Password changed.'); setCurrentPassword(''); setNewPassword(''); setError(null); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const enroll = useMutation({
    mutationFn: () => api.post<EnrollResult>('/auth/mfa/enroll'),
    onSuccess: (result) => { setEnrollment(result); setError(null); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const verify = useMutation({
    mutationFn: () => api.post<VerifyResult>('/auth/mfa/verify', { code }),
    onSuccess: (result) => {
      setRecoveryCodes(result.recoveryCodes);
      setEnrollment(null);
      setCode('');
      void queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const disable = useMutation({
    mutationFn: () => api.post('/auth/mfa/disable'),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['auth', 'mfa-status'] }); setRecoveryCodes([]); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <PageHeader title="Security" description="Password and two-factor authentication settings." />
      {error && <Alert variant="error">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <Card>
        <CardContent className="space-y-3">
          <h2 className="text-sm font-semibold">Change password</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <div><Label htmlFor="sec-current">Current password</Label><Input id="sec-current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
            <div><Label htmlFor="sec-new">New password</Label><Input id="sec-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
          </div>
          <Button disabled={!currentPassword || !newPassword} onClick={() => change.mutate()}>Change password</Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Two-factor authentication</h2>
            <Badge variant={status.data?.enabled ? 'success' : 'outline'}>{status.data?.enabled ? 'Enabled' : 'Disabled'}</Badge>
          </div>
          {!status.data?.enabled ? (
            <>
              <Button onClick={() => enroll.mutate()}>Enroll authenticator</Button>
              {enrollment && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Add this secret to your authenticator app: <code>{enrollment.secret}</code></p>
                  <div><Label htmlFor="sec-code">Six-digit code</Label><Input id="sec-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
                  <Button onClick={() => verify.mutate()}>Verify and enable</Button>
                </div>
              )}
            </>
          ) : (
            <Button variant="outline" onClick={() => disable.mutate()}>Disable MFA</Button>
          )}
          {recoveryCodes.length > 0 && (
            <Alert variant="info">
              Save these recovery codes: {recoveryCodes.join(', ')}
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}