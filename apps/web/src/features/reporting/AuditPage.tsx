import { Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { AuditEntry } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

export function AuditPage() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const params = new URLSearchParams();
  if (action) params.set('action', action);
  if (entityType) params.set('entityType', entityType);
  if (fromDate) params.set('fromDate', fromDate);
  if (toDate) params.set('toDate', toDate);
  const query = params.toString();

  const list = useQuery({
    queryKey: ['reporting', 'audit', query],
    queryFn: () => api.get<AuditEntry[]>(`/audit${query ? `?${query}` : ''}`),
  });

  if (list.isPending) return <LoadingState label="Loading audit history" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Audit History" description="Append-only record of important business actions." />
      <Card>
        <CardContent className="grid gap-3 md:grid-cols-5">
          <div><Label htmlFor="audit-action">Action</Label><Input id="audit-action" value={action} onChange={(e) => setAction(e.target.value)} placeholder="journal.posted" /></div>
          <div><Label htmlFor="audit-entity">Entity type</Label><Input id="audit-entity" value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="journal" /></div>
          <div><Label htmlFor="audit-from">From</Label><Input id="audit-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></div>
          <div><Label htmlFor="audit-to">To</Label><Input id="audit-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} /></div>
          <div className="flex items-end">
            <Button variant="outline" onClick={() => {
              setAction(''); setEntityType(''); setFromDate(''); setToDate('');
            }}>Reset</Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>Summary</TableHead></TableRow></TableHeader>
            <TableBody>
              {list.data.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{new Date(entry.createdAt).toLocaleString()}</TableCell>
                  <TableCell>{entry.actorId ?? 'System'}</TableCell>
                  <TableCell>{entry.action}</TableCell>
                  <TableCell>{entry.entityType}{entry.entityId ? ` / ${entry.entityId}` : ''}</TableCell>
                  <TableCell>{entry.summary ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
