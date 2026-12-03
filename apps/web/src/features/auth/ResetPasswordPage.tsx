import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@forgerp/ui';
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { api, getErrorMessage } from '../../api/client';

export function ResetPasswordPage() {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    try {
      await api.post('/auth/password/reset', { token, newPassword: password });
      setError(null);
      setMessage('Password reset. You can sign in now.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle className="text-lg">Choose a new password</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}
          <div>
            <Label htmlFor="reset-password">New password</Label>
            <Input id="reset-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1 text-xs text-muted-foreground">At least 12 characters with a mix of character types.</p>
          </div>
          <Button className="w-full" disabled={!token || !password} onClick={() => void submit()}>Reset password</Button>
          <p className="text-center text-sm"><Link to="/login" className="text-primary hover:underline">Back to sign in</Link></p>
        </CardContent>
      </Card>
    </main>
  );
}