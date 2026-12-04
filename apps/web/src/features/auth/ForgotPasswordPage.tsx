import { Alert, Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from '@forgerp/ui';
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { api, getErrorMessage } from '../../api/client';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    try {
      await api.post('/auth/password/forgot', { email });
      setError(null);
      setMessage('If the account exists, a reset link has been sent.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-lg">Reset your password</CardTitle>
          <p className="text-xs text-muted-foreground">Enter your account email to receive a reset link.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <Alert variant="error">{error}</Alert>}
          {message && <Alert variant="success">{message}</Alert>}
          <div>
            <Label htmlFor="forgot-email">Email</Label>
            <Input id="forgot-email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button className="w-full" disabled={!email.trim()} onClick={() => void submit()}>Send reset link</Button>
          <p className="text-center text-sm"><Link to="/login" className="text-primary hover:underline">Back to sign in</Link></p>
        </CardContent>
      </Card>
    </main>
  );
}