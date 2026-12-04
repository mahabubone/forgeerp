import { Badge, Button, Card, CardContent, Label, Select } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Notification } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { notificationLabel } from '../../lib/reporting-ui';
import type { AppRoutePath } from '../../routes';

const ROUTES: Record<string, AppRoutePath> = {
  sales_order: '/sales/orders',
  purchase_order: '/procurement/purchase-orders',
  purchase_requisition: '/procurement/requisitions',
  journal: '/finance/journals',
  work_order: '/manufacturing/work-orders',
  stock_balance: '/inventory/stock',
};

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['reporting', 'notifications', unreadOnly],
    queryFn: () => api.get<Notification[]>(`/notifications${unreadOnly ? '?unreadOnly=true' : ''}`),
  });
  const unread = useQuery({
    queryKey: ['reporting', 'notifications', 'unread-count'],
    queryFn: () => api.get<number>('/notifications/unread-count'),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: async () => {
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ['reporting', 'notifications'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const markAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reporting', 'notifications'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading notifications" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description="Actionable prompts linked to their source records."
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Label htmlFor="notification-filter" className="sr-only">Filter notifications</Label>
            <Select id="notification-filter" value={unreadOnly ? 'unread' : 'all'} onChange={(e) => setUnreadOnly(e.target.value === 'unread')}>
              <option value="all">All</option>
              <option value="unread">Unread</option>
            </Select>
            <Badge variant="secondary">{unread.data ?? 0} unread</Badge>
            <Button
              variant="outline"
              disabled={(unread.data ?? 0) === 0}
              onClick={() => markAll.mutate()}
            >
              Mark all as read
            </Button>
          </div>

          {list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No notifications.</p>
          ) : (
            <div className="divide-y">
              {list.data.map((notification) => {
                const to = ROUTES[notification.entityType];
                return (
                  <div key={notification.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{notification.title}</span>
                        <Badge variant={notification.readAt ? 'secondary' : 'default'}>
                          {notificationLabel(notification.type)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{notification.message}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(notification.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {to ? (
                        <Link to={to} className="text-sm text-primary hover:underline">Open</Link>
                      ) : (
                        <span className="text-sm text-muted-foreground">No linked view</span>
                      )}
                      {!notification.readAt && (
                        <Button size="sm" variant="outline" onClick={() => markRead.mutate(notification.id)}>
                          Mark read
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
