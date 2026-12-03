import {
  Alert,
  Badge,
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
import { inventoryKeys } from '../../api/keys';
import {
  isActiveStatus,
  statusLabel,
  type Warehouse,
  type WarehouseLocation,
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
import { validateCode } from '../../lib/inventory';

function addressText(address: unknown): string {
  if (!address) return '';
  if (typeof address === 'string') return address;
  if (typeof address === 'object') {
    const value = address as Record<string, unknown>;
    return [value.line1, value.line2, value.city, value.state, value.postalCode, value.country]
      .filter((part) => typeof part === 'string' && part.trim())
      .join(', ');
  }
  return String(address);
}

interface WarehouseFormState {
  id: string | null;
  code: string;
  name: string;
  address: string;
  notes: string;
}

interface LocationFormState {
  id: string | null;
  code: string;
  name: string;
}

export function WarehousesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(PERMISSION.inventoryView);
  const canManage = hasPermission(PERMISSION.inventoryManage);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [warehouseForm, setWarehouseForm] = useState<WarehouseFormState | null>(null);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [warehouseStatusTarget, setWarehouseStatusTarget] = useState<Warehouse | null>(null);
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null);
  const [locationForm, setLocationForm] = useState<LocationFormState | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationStatusTarget, setLocationStatusTarget] = useState<WarehouseLocation | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const warehousesQuery = useQuery({
    queryKey: inventoryKeys.warehouses,
    queryFn: () => api.get<Warehouse[]>('/warehouses'),
    enabled: canView,
  });
  const warehouses = warehousesQuery.data ?? [];

  const locationsQuery = useQuery({
    queryKey: inventoryKeys.locations(selectedWarehouse?.id ?? ''),
    queryFn: () =>
      api.get<WarehouseLocation[]>(
        `/warehouses/${encodeURIComponent(selectedWarehouse!.id)}/locations`,
      ),
    enabled: selectedWarehouse !== null,
  });
  const locations = locationsQuery.data ?? [];

  const warehouseMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | null;
      payload: Record<string, unknown>;
    }) =>
      id
        ? api.patch<Warehouse>(`/warehouses/${encodeURIComponent(id)}`, payload)
        : api.post<Warehouse>('/warehouses', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.warehouses });
    },
  });

  const warehouseStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Warehouse>(`/warehouses/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: inventoryKeys.warehouses });
    },
  });

  const locationMutation = useMutation({
    mutationFn: ({
      warehouseId,
      locationId,
      payload,
    }: {
      warehouseId: string;
      locationId: string | null;
      payload: Record<string, unknown>;
    }) =>
      locationId
        ? api.patch<WarehouseLocation>(`/locations/${encodeURIComponent(locationId)}`, payload)
        : api.post<WarehouseLocation>(`/warehouses/${encodeURIComponent(warehouseId)}/locations`, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: inventoryKeys.locations(selectedWarehouse?.id ?? ''),
      });
    },
  });

  const locationStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<WarehouseLocation>(`/locations/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: inventoryKeys.locations(selectedWarehouse?.id ?? ''),
      });
    },
  });

  const visible = warehouses.filter((warehouse) => {
    if (statusFilter === 'active' && !isActiveStatus(warehouse.status)) return false;
    if (statusFilter === 'inactive' && isActiveStatus(warehouse.status)) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${warehouse.code} ${warehouse.name}`.toLowerCase().includes(needle);
  });

  function openCreate() {
    setWarehouseError(null);
    setFeedback(null);
    setWarehouseForm({ id: null, code: '', name: '', address: '', notes: '' });
  }

  function openEdit(warehouse: Warehouse) {
    setWarehouseError(null);
    setFeedback(null);
    setWarehouseForm({
      id: warehouse.id,
      code: warehouse.code,
      name: warehouse.name,
      address: addressText(warehouse.address),
      notes: warehouse.notes ?? '',
    });
  }

  async function saveWarehouse() {
    if (!warehouseForm) return;
    setWarehouseError(null);
    setFeedback(null);
    const codeError =
      warehouseForm.id === null
        ? validateCode(warehouseForm.code, warehouses.map((item) => item.code), 'Warehouse code')
        : null;
    if (codeError) {
      setWarehouseError(codeError);
      return;
    }
    if (!warehouseForm.name.trim()) {
      setWarehouseError('Warehouse name is required.');
      return;
    }
    try {
      const saved = await warehouseMutation.mutateAsync({
        id: warehouseForm.id,
        payload: {
          ...(warehouseForm.id ? {} : { code: warehouseForm.code.trim().toUpperCase() }),
          name: warehouseForm.name.trim(),
          address: warehouseForm.address.trim(),
          notes: warehouseForm.notes.trim(),
        },
      });
      setFeedback(`${saved.code} was ${warehouseForm.id ? 'updated' : 'created'}.`);
      setWarehouseForm(null);
    } catch (error) {
      setWarehouseError(getErrorMessage(error, 'Could not save this warehouse.'));
    }
  }

  async function changeWarehouseStatus() {
    if (!warehouseStatusTarget) return;
    setFeedback(null);
    try {
      const updated = await warehouseStatusMutation.mutateAsync({
        id: warehouseStatusTarget.id,
        status: isActiveStatus(warehouseStatusTarget.status) ? 'inactive' : 'active',
      });
      setFeedback(`${updated.code} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setWarehouseStatusTarget(null);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change warehouse status.'));
      setWarehouseStatusTarget(null);
    }
  }

  async function saveLocation() {
    if (!selectedWarehouse || !locationForm) return;
    setLocationError(null);
    setFeedback(null);
    if (locationForm.id === null) {
      const error = validateCode(
        locationForm.code,
        locations.map((item) => item.code),
        'Location code',
      );
      if (error) {
        setLocationError(error);
        return;
      }
    }
    if (!locationForm.name.trim()) {
      setLocationError('Location name is required.');
      return;
    }
    try {
      const saved = await locationMutation.mutateAsync({
        warehouseId: selectedWarehouse.id,
        locationId: locationForm.id,
        payload: {
          ...(locationForm.id ? {} : { code: locationForm.code.trim().toUpperCase() }),
          name: locationForm.name.trim(),
        },
      });
      setFeedback(`${saved.code} was ${locationForm.id ? 'updated' : 'created'}.`);
      setLocationForm(null);
    } catch (error) {
      setLocationError(getErrorMessage(error, 'Could not save this location.'));
    }
  }

  async function changeLocationStatus() {
    if (!locationStatusTarget) return;
    setFeedback(null);
    try {
      const updated = await locationStatusMutation.mutateAsync({
        id: locationStatusTarget.id,
        status: isActiveStatus(locationStatusTarget.status) ? 'inactive' : 'active',
      });
      setFeedback(`${updated.code} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setLocationStatusTarget(null);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change location status.'));
      setLocationStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Warehouses and Locations" description="Storage locations for stock." />
        <EmptyState
          title="Access restricted"
          description="You need inventory view permission to see warehouses."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Warehouses and Locations"
        description="Define where stock is held. Only active warehouses can be used for new stock operations."
        actions={canManage ? <Button size="sm" onClick={openCreate}>New warehouse</Button> : null}
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="warehouse-search" className="sr-only">Search warehouses</Label>
            <Input
              id="warehouse-search"
              placeholder="Search code or name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="warehouse-status" className="sr-only">Filter by status</Label>
            <Select
              id="warehouse-status"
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

      {warehousesQuery.isPending ? <LoadingState label="Loading warehouses…" /> : null}
      {warehousesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(warehousesQuery.error, 'Could not load warehouses.')}
          onRetry={() => void warehousesQuery.refetch()}
        />
      ) : null}
      {warehousesQuery.isSuccess && warehouses.length === 0 ? (
        <EmptyState
          title="No warehouses yet"
          description="Create a warehouse before posting stock balances."
          action={canManage ? <Button onClick={openCreate}>New warehouse</Button> : undefined}
        />
      ) : null}
      {warehouses.length > 0 && visible.length === 0 ? (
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
                  <TableHead>Address</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((warehouse) => (
                  <TableRow key={warehouse.id}>
                    <TableCell className="font-mono text-xs">{warehouse.code}</TableCell>
                    <TableCell className="font-medium">{warehouse.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {addressText(warehouse.address) || '—'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {warehouse.notes || '—'}
                    </TableCell>
                    <TableCell><StatusBadge status={warehouse.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedWarehouse(warehouse)}>
                            Locations
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(warehouse)}>
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(warehouse.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setWarehouseStatusTarget(warehouse)}
                          >
                            {isActiveStatus(warehouse.status) ? 'Deactivate' : 'Reactivate'}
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
        open={warehouseForm !== null}
        onOpenChange={(open) => {
          if (!open) setWarehouseForm(null);
        }}
        title={warehouseForm?.id ? 'Edit warehouse' : 'New warehouse'}
        description="A warehouse code is unique within the active organization."
        footer={
          <>
            <Button variant="outline" onClick={() => setWarehouseForm(null)}>Cancel</Button>
            <Button disabled={warehouseMutation.isPending} onClick={() => void saveWarehouse()}>
              {warehouseMutation.isPending ? 'Saving…' : 'Save warehouse'}
            </Button>
          </>
        }
      >
        {warehouseForm ? (
          <div className="space-y-3">
            {warehouseError ? <Alert variant="error">{warehouseError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="warehouse-code">Code</Label>
                <Input
                  id="warehouse-code"
                  value={warehouseForm.code}
                  disabled={Boolean(warehouseForm.id) || warehouseMutation.isPending}
                  placeholder="RAW"
                  onChange={(event) =>
                    setWarehouseForm({ ...warehouseForm, code: event.target.value.toUpperCase() })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="warehouse-name">Name</Label>
                <Input
                  id="warehouse-name"
                  value={warehouseForm.name}
                  disabled={warehouseMutation.isPending}
                  onChange={(event) =>
                    setWarehouseForm({ ...warehouseForm, name: event.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="warehouse-address">Address</Label>
              <Input
                id="warehouse-address"
                value={warehouseForm.address}
                disabled={warehouseMutation.isPending}
                placeholder="Optional"
                onChange={(event) =>
                  setWarehouseForm({ ...warehouseForm, address: event.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="warehouse-notes">Notes</Label>
              <Input
                id="warehouse-notes"
                value={warehouseForm.notes}
                disabled={warehouseMutation.isPending}
                placeholder="Optional"
                onChange={(event) =>
                  setWarehouseForm({ ...warehouseForm, notes: event.target.value })
                }
              />
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={warehouseStatusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setWarehouseStatusTarget(null);
        }}
        title={warehouseStatusTarget && isActiveStatus(warehouseStatusTarget.status) ? 'Deactivate this warehouse?' : 'Reactivate this warehouse?'}
        description={
          warehouseStatusTarget && isActiveStatus(warehouseStatusTarget.status)
            ? 'The warehouse cannot be selected for new stock operations. Historical balances and movements remain readable.'
            : 'The warehouse can be used for new stock operations again.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setWarehouseStatusTarget(null)}>Cancel</Button>
            <Button
              variant={warehouseStatusTarget && isActiveStatus(warehouseStatusTarget.status) ? 'destructive' : 'default'}
              disabled={warehouseStatusMutation.isPending}
              onClick={() => void changeWarehouseStatus()}
            >
              {warehouseStatusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />

      <Dialog
        open={selectedWarehouse !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedWarehouse(null);
        }}
        title={selectedWarehouse ? `Locations in ${selectedWarehouse.code}` : 'Locations'}
        description="One level of storage locations per warehouse."
        className="max-w-2xl"
        footer={<Button variant="outline" onClick={() => setSelectedWarehouse(null)}>Close</Button>}
      >
        {selectedWarehouse && canManage ? (
          <div className="mb-4 space-y-2 rounded-md border p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Add location
            </p>
            {locationError ? <Alert variant="error">{locationError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="location-code">Code</Label>
                <Input
                  id="location-code"
                  value={locationForm?.code ?? ''}
                  disabled={Boolean(locationForm?.id) || locationMutation.isPending}
                  placeholder="A-01"
                  onChange={(event) =>
                    setLocationForm({
                      id: null,
                      code: event.target.value.toUpperCase(),
                      name: locationForm?.name ?? '',
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location-name">Name</Label>
                <Input
                  id="location-name"
                  value={locationForm?.name ?? ''}
                  placeholder="Shelf A1"
                  onChange={(event) =>
                    setLocationForm({
                      id: locationForm?.id ?? null,
                      code: locationForm?.code ?? '',
                      name: event.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              {locationForm?.id ? (
                <Button variant="ghost" size="sm" onClick={() => setLocationForm(null)}>
                  Cancel edit
                </Button>
              ) : null}
              <Button
                size="sm"
                disabled={locationMutation.isPending}
                onClick={() => void saveLocation()}
              >
                {locationMutation.isPending ? 'Saving…' : locationForm?.id ? 'Save location' : 'Add location'}
              </Button>
            </div>
          </div>
        ) : null}

        {locationsQuery.isPending ? <LoadingState label="Loading locations…" /> : null}
        {locationsQuery.isError ? (
          <ErrorState
            message={getErrorMessage(locationsQuery.error, 'Could not load locations.')}
            onRetry={() => void locationsQuery.refetch()}
          />
        ) : null}
        {locationsQuery.isSuccess && locations.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No locations in this warehouse yet.
          </p>
        ) : null}
        {locations.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {locations.map((location) => (
                <TableRow key={location.id}>
                  <TableCell className="font-mono text-xs">{location.code}</TableCell>
                  <TableCell>{location.name}</TableCell>
                  <TableCell><Badge variant={isActiveStatus(location.status) ? 'success' : 'warning'}>{statusLabel(location.status)}</Badge></TableCell>
                  {canManage ? (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setLocationForm({
                              id: location.id,
                              code: location.code,
                              name: location.name,
                            })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          variant={isActiveStatus(location.status) ? 'outline' : 'ghost'}
                          size="sm"
                          onClick={() => setLocationStatusTarget(location)}
                        >
                          {isActiveStatus(location.status) ? 'Deactivate' : 'Reactivate'}
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </Dialog>

      <Dialog
        open={locationStatusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setLocationStatusTarget(null);
        }}
        title={locationStatusTarget && isActiveStatus(locationStatusTarget.status) ? 'Deactivate this location?' : 'Reactivate this location?'}
        description="Inactive locations cannot be used for new stock operations. History stays readable."
        footer={
          <>
            <Button variant="outline" onClick={() => setLocationStatusTarget(null)}>Cancel</Button>
            <Button
              variant={locationStatusTarget && isActiveStatus(locationStatusTarget.status) ? 'destructive' : 'default'}
              disabled={locationStatusMutation.isPending}
              onClick={() => void changeLocationStatus()}
            >
              {locationStatusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />
    </div>
  );
}
