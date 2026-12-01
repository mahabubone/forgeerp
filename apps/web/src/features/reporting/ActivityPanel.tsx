import { Card, CardContent } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { AuditEntry } from '../../api/types';

interface ActivityPanelProps {
  entityType: string;
  entityId: string;
}

export function ActivityPanel({ entityType, entityId }: ActivityPanelProps) {
  const activity = useQuery({
    queryKey: ['reporting', 'audit', 'entity', entityType, entityId],
    queryFn: () => api.get<AuditEntry[]>(`/audit/entities/${entityType}/${entityId}`),
    enabled: Boolean(entityType && entityId),
  });

  return (
    <Card>
      <CardContent className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Activity</h3>
          <span className="text-xs text-muted-foreground">Append-only history</span>
        </div>
        {activity.isPending ? (
          <p className="text-sm text-muted-foreground">Loading activity…</p>
        ) : activity.error ? (
          <p className="text-sm text-destructive">Could not load activity.</p>
        ) : activity.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity recorded yet.</p>
        ) : (
          <ol className="space-y-2">
            {activity.data.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{entry.action}</p>
                  {entry.summary ? <p className="text-xs text-muted-foreground">{entry.summary}</p> : null}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}