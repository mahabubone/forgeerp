import { Spinner } from '@forgerp/ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, type ReactNode } from 'react';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../auth/AuthProvider';
import { ErrorState } from './StateViews';

/** Route guard: identity always comes from the session resolved by /auth/me. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated, error, refetchMe } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !error) {
      void navigate({ to: '/login', replace: true });
    }
  }, [isLoading, isAuthenticated, error, navigate]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState
          title="Could not verify your session"
          message={getErrorMessage(error, 'The server could not verify your session.')}
          onRetry={refetchMe}
        />
      </div>
    );
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Spinner label="Checking session" />
        <span>Checking session…</span>
      </div>
    );
  }

  return <>{children}</>;
}
