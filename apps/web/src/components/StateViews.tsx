import { AlertCircle, Inbox, SearchX } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, Badge, Button, Card, CardContent, Spinner } from '@forgerp/ui';
import { isActiveStatus, statusLabel } from '../api/types';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1>{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadingState({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground">
      <Spinner label={label} />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <Inbox aria-hidden="true" className="h-7 w-7 text-muted-foreground" />
        <p className="font-medium">{title}</p>
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
        {action ? <div className="mt-2">{action}</div> : null}
      </CardContent>
    </Card>
  );
}

export function NoResultsState({ onClear }: { onClear?: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
        <SearchX aria-hidden="true" className="h-7 w-7 text-muted-foreground" />
        <p className="font-medium">No matching records</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Adjust the search or filters to see more records.
        </p>
        {onClear ? (
          <Button variant="outline" size="sm" className="mt-2" onClick={onClear}>
            Clear filters
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  return (
    <Badge variant={isActiveStatus(status) ? 'success' : 'warning'}>{statusLabel(status)}</Badge>
  );
}

export function ErrorState({
  message,
  onRetry,
  title = 'Unable to load this page',
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <div className="space-y-3">
      <Alert variant="error" title={title}>
        {message}
      </Alert>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <AlertCircle aria-hidden="true" className="h-4 w-4" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}
