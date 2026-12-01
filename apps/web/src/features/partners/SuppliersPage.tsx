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
  type BankDetails,
  type Contact,
  type Supplier,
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
import { AddressEditor, BankDetailsEditor, ContactEditor } from './PartnerFields';

interface SupplierFormState {
  code: string;
  name: string;
  contacts: Contact[];
  address: Address;
  paymentTerms: string;
  leadTimeNotes: string;
  bankDetails: BankDetails;
}

const EMPTY_ADDRESS: Address = {
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

const EMPTY_BANK: BankDetails = {
  bankName: '',
  accountName: '',
  accountNumber: '',
  routingNumber: '',
};

function initialState(supplier: Supplier | null): SupplierFormState {
  return {
    code: supplier?.code ?? '',
    name: supplier?.name ?? '',
    contacts: (supplier?.contacts ?? []).map((contact) => ({ ...contact })),
    address: { ...EMPTY_ADDRESS, ...(supplier?.address ?? {}) },
    paymentTerms: supplier?.paymentTerms ?? '',
    leadTimeNotes: supplier?.leadTimeNotes ?? '',
    bankDetails: { ...EMPTY_BANK, ...(supplier?.bankDetails ?? {}) },
  };
}

export function SuppliersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission([PERMISSION.partnerView, PERMISSION.partnerManage]);
  const canManage = hasPermission(PERMISSION.partnerManage);
  const canViewBank = hasPermission(PERMISSION.bankView);
  const canEditBank = canViewBank && hasPermission(PERMISSION.bankManage);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [formTarget, setFormTarget] = useState<Supplier | 'new' | null>(null);
  const [form, setForm] = useState<SupplierFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Supplier | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const suppliersQuery = useQuery({
    queryKey: partnerKeys.suppliers,
    queryFn: () => api.get<Supplier[]>('/suppliers'),
    enabled: canView,
  });
  const suppliers = suppliersQuery.data ?? [];

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | null;
      payload: Record<string, unknown>;
    }) =>
      id
        ? api.patch<Supplier>(`/suppliers/${encodeURIComponent(id)}`, payload)
        : api.post<Supplier>('/suppliers', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: partnerKeys.suppliers });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Supplier>(`/suppliers/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: partnerKeys.suppliers });
    },
  });

  const visible = suppliers.filter((supplier) => {
    if (statusFilter === 'active' && !isActiveStatus(supplier.status)) return false;
    if (statusFilter === 'inactive' && isActiveStatus(supplier.status)) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${supplier.code} ${supplier.name}`.toLowerCase().includes(needle);
  });

  function openCreate() {
    setFormError(null);
    setFormTarget('new');
    setForm(initialState(null));
  }

  function openEdit(supplier: Supplier) {
    setFormError(null);
    setFormTarget(supplier);
    setForm(initialState(supplier));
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
      suppliers.some((supplier) => supplier.code.trim().toUpperCase() === code)
    ) {
      setFormError('That supplier code already exists in this organization.');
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
      address: form.address,
      paymentTerms: form.paymentTerms.trim(),
      leadTimeNotes: form.leadTimeNotes.trim(),
    };
    // Never send bank details unless the actor is explicitly allowed to manage them.
    if (canEditBank) payload.bankDetails = form.bankDetails;
    try {
      const saved = await saveMutation.mutateAsync({
        id: formTarget === 'new' ? null : formTarget.id,
        payload,
      });
      setFeedback(`${saved.name} was ${formTarget === 'new' ? 'created' : 'updated'}.`);
      setFormTarget(null);
      setForm(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save this supplier.'));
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
      setFeedback(getErrorMessage(error, 'Could not change supplier status.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Suppliers" description="Business partners you buy from." />
        <EmptyState
          title="Access restricted"
          description="You need business partner view permission to see suppliers."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="Contacts, commercial terms and restricted banking information."
        actions={canManage ? <Button size="sm" onClick={openCreate}>New supplier</Button> : null}
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="supplier-search" className="sr-only">Search suppliers</Label>
            <Input
              id="supplier-search"
              placeholder="Search code or name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="supplier-status" className="sr-only">Filter by status</Label>
            <Select
              id="supplier-status"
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

      {suppliersQuery.isPending ? <LoadingState label="Loading suppliers…" /> : null}
      {suppliersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(suppliersQuery.error, 'Could not load suppliers.')}
          onRetry={() => void suppliersQuery.refetch()}
        />
      ) : null}
      {suppliersQuery.isSuccess && suppliers.length === 0 ? (
        <EmptyState
          title="No suppliers yet"
          description="Create a supplier with a unique code to start recording purchase partners."
          action={canManage ? <Button onClick={openCreate}>New supplier</Button> : undefined}
        />
      ) : null}
      {suppliers.length > 0 && visible.length === 0 ? (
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
                  <TableHead>Lead time notes</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell className="font-mono text-xs">{supplier.code}</TableCell>
                    <TableCell className="font-medium">{supplier.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {supplier.contacts.length}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {supplier.paymentTerms || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {supplier.leadTimeNotes || '—'}
                    </TableCell>
                    <TableCell><StatusBadge status={supplier.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(supplier)}>
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(supplier.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setStatusTarget(supplier)}
                          >
                            {isActiveStatus(supplier.status) ? 'Deactivate' : 'Reactivate'}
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
        title={formTarget === 'new' ? 'New supplier' : 'Edit supplier'}
        description="Identity, contacts, commercial terms and restricted banking details."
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
              {saveMutation.isPending ? 'Saving…' : 'Save supplier'}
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
                  <Label htmlFor="supplier-code">Code</Label>
                  <Input
                    id="supplier-code"
                    value={form.code}
                    disabled={formTarget !== 'new' || saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="supplier-name">Name</Label>
                  <Input
                    id="supplier-name"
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

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Address
              </h3>
              <AddressEditor
                idPrefix="supplier"
                value={form.address}
                disabled={saveMutation.isPending}
                onChange={(address) => setForm({ ...form, address })}
              />
            </section>

            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Commercial terms
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="supplier-payment-terms">Payment terms</Label>
                  <Input
                    id="supplier-payment-terms"
                    value={form.paymentTerms}
                    placeholder="e.g. NET-30"
                    disabled={saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, paymentTerms: event.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="supplier-lead-time">Lead time notes</Label>
                  <Input
                    id="supplier-lead-time"
                    value={form.leadTimeNotes}
                    placeholder="Optional"
                    disabled={saveMutation.isPending}
                    onChange={(event) => setForm({ ...form, leadTimeNotes: event.target.value })}
                  />
                </div>
              </div>
            </section>

            {canViewBank ? (
              <section className="space-y-3 border-t pt-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Bank details (restricted)
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {canEditBank
                      ? 'Only users with banking permission can view or change these values.'
                      : 'You can view these values but need bank.manage to change them.'}
                  </p>
                </div>
                <BankDetailsEditor
                  value={form.bankDetails}
                  disabled={!canEditBank || saveMutation.isPending}
                  onChange={(bankDetails) => setForm({ ...form, bankDetails })}
                />
              </section>
            ) : null}
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this supplier?' : 'Reactivate this supplier?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'The supplier cannot be selected on new purchase documents. Historical records remain intact.'
            : 'The supplier can be selected on new purchase documents again.'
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
