import { Alert, Button, Card, CardContent, CardHeader, CardTitle } from '@forgerp/ui';
import { useState } from 'react';
import { api } from '../../api/client';

const GENERIC_ERROR = 'This verification link is invalid or has expired. Request a new one and try again.';

export function VerifyEmailPage() {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  async function verify() {
    setStatus('saving');
    try {
      await api.post('/auth/email/verify', { token });
      setStatus('success');
    } catch {
      // Intentional: do not disclose whether an account or token exists.
      setStatus('error');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-lg">Verify your email address</CardTitle>
          <p className="text-xs text-muted-foreground">Confirm the address used for your ForgeERP account.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {status === 'success' && (
            <Alert variant="success">Email verified. You can sign in now.</Alert>
          )}
          {status === 'error' && <Alert variant="error">{GENERIC_ERROR}</Alert>}
          {status !== 'success' && (
            <Button className="w-full" disabled={!token || status === 'saving'} onClick={() => void verify()}>
              Verify email
            </Button>
          )}
          <p className="text-center text-sm">
            <a href="/login" className="text-primary hover:underline">Back to sign in</a>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
