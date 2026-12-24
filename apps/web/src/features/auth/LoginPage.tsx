import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Spinner,
} from '@forgerp/ui';
import { useForm } from '@tanstack/react-form';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { Link } from '@tanstack/react-router';
import { ApiError } from '../../api/client';

const GENERIC_AUTH_ERROR = 'Invalid email or password.';

export function LoginPage() {
  const { isLoading, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);
  const [mfaRequired, setMfaRequired] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      void navigate({ to: '/', replace: true });
    }
  }, [isLoading, isAuthenticated, navigate]);

  const form = useForm({
    defaultValues: { email: '', password: '', mfaCode: '' },
    onSubmit: async ({ value }) => {
      setAuthError(null);
      try {
        await login({
          email: value.email.trim(),
          password: value.password,
          ...(mfaRequired ? { mfaCode: value.mfaCode.trim() } : {}),
        });
        await navigate({ to: '/', replace: true });
      } catch (error) {
        const errorCode =
          error instanceof ApiError && error.payload && typeof error.payload === 'object'
            ? (error.payload as { code?: unknown }).code
            : undefined;
        if (error instanceof ApiError && error.status === 403 && errorCode === 'MFA_REQUIRED') {
          setMfaRequired(true);
          setAuthError('Enter the 6-digit code from your authenticator app.');
          return;
        }
        // Intentional: authentication failures must not reveal which field was wrong.
        setAuthError(GENERIC_AUTH_ERROR);
      }
    },
  });

  if (isLoading || isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        <Spinner label="Checking session" />
        <span className="ml-2">Checking session…</span>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm shadow-md">
        <CardHeader className="gap-2 pb-2">
          <span className="flex h-9 w-9 items-center justify-center rounded bg-primary text-sm font-bold text-primary-foreground">
            F
          </span>
          <CardTitle className="text-lg">Sign in to ForgeERP</CardTitle>
          <p className="text-xs text-muted-foreground">
            Use your organization account to continue.
          </p>
        </CardHeader>
        <CardContent>
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void form.handleSubmit();
            }}
            className="space-y-4"
          >
            {authError ? (
              <Alert variant="error" title="Sign in failed">
                {authError}
              </Alert>
            ) : null}

            <form.Field
              name="email"
              validators={{
                onChange: ({ value }) => {
                  if (!value.trim()) return 'Email is required.';
                  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
                    return 'Enter a valid email address.';
                  }
                  return undefined;
                },
              }}
            >
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor={field.name}>Email</Label>
                  <Input
                    id={field.name}
                    name={field.name}
                    type="email"
                    autoComplete="username"
                    placeholder="you@company.com"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    aria-describedby={field.state.meta.errors.length > 0 ? `${field.name}-error` : undefined}
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                    <p id={`${field.name}-error`} className="text-xs text-destructive">
                      {String(field.state.meta.errors[0])}
                    </p>
                  ) : null}
                </div>
              )}
            </form.Field>

            <form.Field
              name="password"
              validators={{
                onChange: ({ value }) => (value ? undefined : 'Password is required.'),
              }}
            >
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor={field.name}>Password</Label>
                  <Input
                    id={field.name}
                    name={field.name}
                    type="password"
                    autoComplete="current-password"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                    aria-describedby={field.state.meta.errors.length > 0 ? `${field.name}-error` : undefined}
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                    <p id={`${field.name}-error`} className="text-xs text-destructive">
                      {String(field.state.meta.errors[0])}
                    </p>
                  ) : null}
                </div>
              )}
            </form.Field>

            {mfaRequired ? (
              <form.Field
                name="mfaCode"
                validators={{
                  onChange: ({ value }) =>
                    value.trim() ? undefined : 'Authenticator code is required.',
                }}
              >
                {(field) => (
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>Authenticator code</Label>
                    <Input
                      id={field.name}
                      name={field.name}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      value={field.state.value}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={field.state.meta.isTouched && field.state.meta.errors.length > 0}
                      aria-describedby={field.state.meta.errors.length > 0 ? `${field.name}-error` : undefined}
                    />
                    {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                      <p id={`${field.name}-error`} className="text-xs text-destructive">
                        {String(field.state.meta.errors[0])}
                      </p>
                    ) : null}
                  </div>
                )}
              </form.Field>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={!form.state.canSubmit || form.state.isSubmitting}
            >
              {form.state.isSubmitting ? (
                <>
                  <Spinner label="Signing in" />
                  Signing in…
                </>
              ) : (
                'Sign in'
              )}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm">
            <Link to="/forgot-password" className="text-primary hover:underline">Forgot your password?</Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
