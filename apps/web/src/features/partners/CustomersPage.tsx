import {
  Alert,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Label,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { partnerKeys } from '../../api/keys';
import {
  isActiveStatus,
  statusLabel,
  type Address,
  type Contact,
  type Customer,
} from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  PageHeader,
  StatusBadge,
} from '../../components/StateViews';
import { isValidDecimal } from '../../lib/decimal';
import { AddressEditor, ContactEditor } from './PartnerFields';

interface CustomerFormState {
  code: string;
  name: string;
  contacts: Contact[];
  billingAddress: Address;
  shippingAddress: Address;
  paymentTerms: string;
  taxReference: string;
  creditLimit: string;
}

const EMPTY_ADDRESS: Address = {
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

function initialState(customer: Customer | null): CustomerFormState {
  return {
    code: customer?.code ?? '',
    name: customer?.name ?? '',
    contacts: (customer?.contacts ?? []).map((contact) => ({ ...contact })),
    billingAddress: { ...EMPTY_ADDRESS, ...(customer?.billingAddress ?? {}) },
    shippingAddress: { ...EMPTY_ADDRESS, ...(customer?.shippingAddress ?? {}) },
    paymentTerms: customer?.paymentTerms ?? '',
    taxReference: customer?.taxReference ?? '',
    creditLimit: customer?.creditLimit ?? '',
  };
}

export function CustomersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission([PERMISSION.partnerView, PERMISSION.partnerManage]);
  const canManage = hasPermission(PERMISSION.partnerManage);
  const canViewCredit = hasPermission(PERMISSION.partnerCreditView);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formTarget, setFormTarget] = useState<Customer | 'new' | null>(null);
  const [form, setForm] = useState<CustomerFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Customer | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: partnerKeys.customers,
    queryFn: () => api.get<Customer[]>('/customers'),
    enabled: canView,
  });
  const customers = customersQuery.data ?? [];

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | null;
      payload: Record<string, unknown>;
    }) =>
      id
        ? api.patch<Customer>(`/customers/${encodeURIComponent(id)}`, payload)
        : api.post<Customer>('/customers', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: partnerKeys.customers });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Customer>(`/customers/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: partnerKeys.customers });
    },
  });

  const visible = customers.filter((customer) => {
    if (statusFilter === 'active' && !isActiveStatus(customer.status)) return false;
    if (statusFilter === 'inactive' && isActiveStatus(customer.status)) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${customer.code} ${customer.name}`.toLowerCase().includes(needle);
  });

  function openCreate() {
    setFormError(null);
    setFormTarget('new');
    setForm(initialState(null));
  }

  function openEdit(customer: Customer) {
    setFormError(null);
    setFormTarget(customer);
    setForm(initialState(customer));
  }

  async function save() {
    if (!form || !formTarget) return;
    setFormError(null);
    setFeedback(null);
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    if (!code || !name) {
      setFormError('Code and name are required.');
      return;
    }
    if (
      formTarget === 'new' &&
      customers.some((customer) => customer.code.trim().toUpperCase() === code)
    ) {
      setFormError('That customer code already exists in this organization.');
      return;
    }
    if (canViewCredit && !isValidDecimal(form.creditLimit, { allowEmpty: true, maxScale: 6 })) {
      setFormError('Credit limit must be a non-negative decimal with up to 6 places.');
      return;
    }
    const payload: Record<string, unknown> = {
      ...(formTarget === 'new' ? { code } : {}),
      name,
      contacts: form.contacts.filter((contact) => contact.name.trim()).map((contact) => ({
        name: contact.name.trim(),
        ...(contact.email?.trim() ? { email: contact.email.trim() } : {}),
        ...(contact.phone?.trim() ? { phone: contact.phone.trim() } : {}),
      })),
      billingAddress: form.billingAddress,
      shippingAddress: form.shippingAddress,
      paymentTerms: form.paymentTerms.trim(),
      taxReference: form.taxReference.trim(),
    };
    // The API accepts decimal strings for this field; omit it rather than send null.
    if (canViewCredit && form.creditLimit.trim()) {
      payload.creditLimit = form.creditLimit.trim();
    }
    try {
      const saved = await saveMutation.mutateAsync({
        id: formTarget === 'new' ? null : formTarget.id,
        payload,
      });
      setFeedback(`${saved.name} was ${formTarget === 'new' ? 'created' : 'updated'}.`);
      setFormTarget(null);
      setForm(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save this customer.'));
    }
  }

  async function changeStatus() {
    if (!statusTarget) return;
    setFeedback(null);
    try {
      const updated = await statusMutation.mutateAsync({
        id: statusTarget.id,
        status: isActiveStatus(statusTarget.status) ? 'inactive' : 'active',
      });
      setFeedback(`${updated.name} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setStatusTarget(null);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change customer status.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Customers" description="Business partners you sell to." />
        <EmptyState
          title="Access restricted"
          description="You need business partner view permission to see customers."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Contacts, addresses and commercial terms for customer records."
        actions={canManage ? <Button size="sm" onClick={openCreate}>New customer</Button> : null}
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="customer-search" className="sr-only">Search customers</Label>
            <Input
              id="customer-search"
              placeholder="Search code or name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="customer-status" className="sr-only">Filter by status</Label>
            <Select
              id="customer-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {customersQuery.isPending ? <LoadingState label="Loading customers…" /> : null}
      {customersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(customersQuery.error, 'Could not load customers.')}
          onRetry={() => void customersQuery.refetch()}
        />
      ) : null}
      {customersQuery.isSuccess && customers.length === 0 ? (
        <EmptyState
          title="No customers yet"
          description="Create a customer with a unique code to start recording sales partners."
          action={canManage ? <Button onClick={openCreate}>New customer</Button> : undefined}
        />
      ) : null}
      {customers.length > 0 && visible.length === 0 ? (
        <NoResultsState
          onClear={() => {
            setQuery('');
            setStatusFilter('all');
          }}
        />
      ) : null}

      {visible.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Contacts</TableHead>
                  <TableHead>Payment terms</TableHead>
                  {canViewCredit ? <TableHead>Credit limit</TableHead> : null}
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((customer) => (
                  <TableRow key={customer.id}>
                    <TableCell className="font-mono text-xs">{customer.code}</TableCell>
                    <TableCell className="font-medium">{customer.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {customer.contacts.length}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {customer.paymentTerms || '—'}
                    </TableCell>
                    {canViewCredit ? (
                      <TableCell className="text-xs">{customer.creditLimit || '—'}</TableCell>
                    ) : null}
                    <TableCell><StatusBadge status={customer.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(customer)}>
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(customer.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setStatusTarget(customer)}
                          >
                            {isActiveStatus(customer.status) ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Dialog
        open={form !== null}
        onOpenChange={(open) => {
          if (!open) {
            setForm(null);
            setFormTarget(null);
          }
        }}
        title={formTarget === 'new' ? 'New customer' : 'Edit customer'}
        description="Identity, contacts, addresses and commercial terms."
        className="max-w-3xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setForm(null);
                setFormTarget(null);
              }}
            >
              Cancel
            </Button>
            <Button disabled={saveMutation.isPending} onClick={() => void save()}>
              {saveMutation.isPending ? 'Saving…' : 'Save customer'}
            </Button>
          </>
        }
      >
        {form ? (
          <div className="space-y-5">
            {formError ? <Alert variant="error">{formError}</Alert> : null}
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Identity
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="customer-code">Code</Label>
                  <Input
                    id="customer-code"
                    value={form.code}
                    disabled={formTarget !== 'new' || saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="customer-name">Name</Label>
                  <Input
                    id="customer-name"
                    value={form.name}
                    disabled={saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </div>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Contacts
              </h3>
              <ContactEditor
                contacts={form.contacts}
                disabled={saveMutation.isPending}
                onChange={(contacts) => setForm({ ...form, contacts })}
              />
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Addresses
              </h3>
              <div className="space-y-2">
                <Label>Billing address</Label>
                <AddressEditor
                  idPrefix="billing"
                  value={form.billingAddress}
                  disabled={saveMutation.isPending}
                  onChange={(billingAddress) => setForm({ ...form, billingAddress })}
                />
              </div>
              <div className="space-y-2 border-t pt-4">
                <Label>Shipping address</Label>
                <AddressEditor
                  idPrefix="shipping"
                  value={form.shippingAddress}
                  disabled={saveMutation.isPending}
                  onChange={(shippingAddress) => setForm({ ...form, shippingAddress })}
                />
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Commercial terms
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="customer-payment-terms">Payment terms</Label>
                  <Input
                    id="customer-payment-terms"
                    value={form.paymentTerms}
                    placeholder="e.g. NET-30"
                    disabled={saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, paymentTerms: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="customer-tax-reference">Tax reference</Label>
                  <Input
                    id="customer-tax-reference"
                    value={form.taxReference}
                    disabled={saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, taxReference: event.target.value })}
                  />
                </div>
                {canViewCredit ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="customer-credit-limit">Credit limit</Label>
                    <Input
                      id="customer-credit-limit"
                      inputMode="decimal"
                      value={form.creditLimit}
                      disabled={saveMutation.isPending}
                      placeholder="0.00"
                      onChange={(event) =>
                        setForm({ ...form, creditLimit: event.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Stored for reference; not enforced during order confirmation in this release.
                    </p>
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this customer?' : 'Reactivate this customer?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'The customer cannot be selected on new documents. Historical records remain intact.'
            : 'The customer can be selected on new documents again.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusTarget(null)}>Cancel</Button>
            <Button
              variant={statusTarget && isActiveStatus(statusTarget.status) ? 'destructive' : 'default'}
              disabled={statusMutation.isPending}
              onClick={() => void changeStatus()}
            >
              {statusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />
    </div>
  );
}
