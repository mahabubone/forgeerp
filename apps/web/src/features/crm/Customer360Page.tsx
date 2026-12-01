import { Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { Customer } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Contact { id: string; name: string; role: string | null; }
interface Activity { id: string; type: string; summary: string; activityDate: string; }
interface Customer360 {
  customer: Customer;
  contacts: Contact[];
  activities: Activity[];
  financials: { customerId: string; invoices: unknown[]; receipts: unknown[] };
  orders: { id: string; number: string; status: string }[];
}

export function Customer360Page() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.crmManage);
  const [customerId, setCustomerId] = useState('');
  const [contactName, setContactName] = useState('');
  const [activityType, setActivityType] = useState('call');
  const [activitySummary, setActivitySummary] = useState('');
  const [error, setError] = useState<string | null>(null);

  const customers = useQuery({
    queryKey: ['crm', 'customers'],
    queryFn: () => api.get<Customer[]>('/customers?status=active'),
  });
  const view = useQuery({
    queryKey: ['crm', 'customer', customerId],
    queryFn: () => api.get<Customer360>(`/customers/${customerId}/360`),
    enabled: Boolean(customerId),
  });

  const addContact = useMutation({
    mutationFn: () => api.post('/customer-contacts', { customerId, name: contactName }),
    onSuccess: async () => { setContactName(''); await queryClient.invalidateQueries({ queryKey: ['crm', 'customer', customerId] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const addActivity = useMutation({
    mutationFn: () => api.post('/customer-activities', { customerId, type: activityType, activityDate: new Date().toISOString().slice(0, 10), summary: activitySummary }),
    onSuccess: async () => { setActivitySummary(''); await queryClient.invalidateQueries({ queryKey: ['crm', 'customer', customerId] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (customers.isPending) return <LoadingState label="Loading customers" />;
  if (customers.error) return <ErrorState message={getErrorMessage(customers.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Customer 360" description="Profile, contacts, activity, balances, and orders in one view." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardContent>
          <Label htmlFor="c360-customer">Customer</Label>
          <Select id="c360-customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Select customer</option>
            {customers.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </CardContent>
      </Card>

      {customerId && view.data && (
        <>
          <Card>
            <CardContent className="grid gap-3 md:grid-cols-3">
              <div><p className="text-xs uppercase text-muted-foreground">Contacts</p><p className="text-lg font-semibold">{view.data.contacts.length}</p></div>
              <div><p className="text-xs uppercase text-muted-foreground">Activities</p><p className="text-lg font-semibold">{view.data.activities.length}</p></div>
              <div><p className="text-xs uppercase text-muted-foreground">Recent orders</p><p className="text-lg font-semibold">{view.data.orders.length}</p></div>
            </CardContent>
          </Card>

          {canManage && (
            <Card>
              <CardContent className="grid gap-3 md:grid-cols-3">
                <div>
                  <Label htmlFor="c360-contact">Add contact</Label>
                  <Input id="c360-contact" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Name" />
                </div>
                <div>
                  <Label htmlFor="c360-type">Activity type</Label>
                  <Select id="c360-type" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                    <option value="call">Call</option>
                    <option value="email">Email</option>
                    <option value="meeting">Meeting</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="c360-summary">Activity summary</Label>
                  <Input id="c360-summary" value={activitySummary} onChange={(e) => setActivitySummary(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button disabled={!contactName.trim()} onClick={() => addContact.mutate()}>Add contact</Button>
                  <Button disabled={!activitySummary.trim()} onClick={() => addActivity.mutate()}>Log activity</Button>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Summary</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                <TableBody>
                  {view.data.activities.length === 0 ? (
                    <TableRow><TableCell>No activity yet.</TableCell></TableRow>
                  ) : view.data.activities.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell><Badge variant="secondary">{a.type}</Badge></TableCell>
                      <TableCell>{a.summary}</TableCell>
                      <TableCell>{new Date(a.activityDate).toLocaleDateString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
      {customerId && view.isPending && <LoadingState label="Loading 360" />}
      {customerId && view.error && <ErrorState message={getErrorMessage(view.error)} />}
    </div>
  );
}