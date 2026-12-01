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
import { fetchAllConversions } from '../../api/catalog';
import { api, getErrorMessage } from '../../api/client';
import { catalogKeys } from '../../api/keys';
import {
  isActiveStatus,
  statusLabel,
  type Unit,
  type UnitConversion,
} from '../../api/types';
import { PERMISSION } from '../../auth/permissions';
import { useAuth } from '../../auth/AuthProvider';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  NoResultsState,
  PageHeader,
  StatusBadge,
} from '../../components/StateViews';
import { isPositiveDecimal, isValidDecimal } from '../../lib/decimal';

interface UnitFormState {
  id: string | null;
  code: string;
  name: string;
  description: string;
}

function statusMatches(unit: Unit, filter: string): boolean {
  if (!filter || filter === 'all') return true;
  return filter === 'active' ? isActiveStatus(unit.status) : !isActiveStatus(unit.status);
}

export function UnitsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission([PERMISSION.productView, PERMISSION.productManage]);
  const canManage = hasPermission(PERMISSION.productManage);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [unitForm, setUnitForm] = useState<UnitFormState | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Unit | null>(null);
  const [conversionUnit, setConversionUnit] = useState<Unit | null>(null);
  const [conversionFrom, setConversionFrom] = useState('');
  const [conversionTo, setConversionTo] = useState('');
  const [conversionFactor, setConversionFactor] = useState('');
  const [conversionError, setConversionError] = useState<string | null>(null);
  const [conversionToDelete, setConversionToDelete] = useState<UnitConversion | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const unitsQuery = useQuery({
    queryKey: catalogKeys.units,
    queryFn: () => api.get<Unit[]>('/units'),
    enabled: canView,
  });
  const units = unitsQuery.data ?? [];
  const unitIds = units.map((unit) => unit.id).join(',');

  const conversionsQuery = useQuery({
    queryKey: [...catalogKeys.conversions, unitIds],
    queryFn: () => fetchAllConversions(units),
    enabled: units.length > 0,
  });
  const conversions = conversionsQuery.data ?? [];
  const activeUnits = units.filter((unit) => isActiveStatus(unit.status));

  const unitMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string | null; payload: Record<string, unknown> }) =>
      id
        ? api.patch<Unit>(`/units/${encodeURIComponent(id)}`, payload)
        : api.post<Unit>('/units', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.units });
      await queryClient.invalidateQueries({ queryKey: catalogKeys.conversions });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Unit>(`/units/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.units });
      await queryClient.invalidateQueries({ queryKey: catalogKeys.conversions });
    },
  });

  const conversionMutation = useMutation({
    mutationFn: (payload: { fromUnitId: string; toUnitId: string; factor: string }) =>
      api.post<UnitConversion>('/units/conversions', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.conversions });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      api.delete<{ ok: true }>(`/units/conversions/${encodeURIComponent(id)}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.conversions });
    },
  });

  const visibleUnits = units.filter((unit) => {
    if (!statusMatches(unit, statusFilter)) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${unit.code} ${unit.name}`.toLowerCase().includes(needle);
  });

  const conversionsForUnit = conversionUnit
    ? conversions.filter(
        (conversion) =>
          conversion.fromUnitId === conversionUnit.id || conversion.toUnitId === conversionUnit.id,
      )
    : [];
  const unitName = (id: string) => units.find((unit) => unit.id === id)?.code ?? id;

  function openCreate() {
    setFeedback(null);
    setUnitError(null);
    setUnitForm({ id: null, code: '', name: '', description: '' });
  }

  function openEdit(unit: Unit) {
    setFeedback(null);
    setUnitError(null);
    setUnitForm({
      id: unit.id,
      code: unit.code,
      name: unit.name,
      description: unit.description ?? '',
    });
  }

  async function saveUnit() {
    if (!unitForm) return;
    setUnitError(null);
    setFeedback(null);
    const code = unitForm.code.trim().toUpperCase();
    const name = unitForm.name.trim();
    if (!code || !name) {
      setUnitError('Code and name are required.');
      return;
    }
    if (
      !unitForm.id &&
      units.some((unit) => unit.code.trim().toUpperCase() === code)
    ) {
      setUnitError('That unit code already exists in this organization.');
      return;
    }
    try {
      const saved = await unitMutation.mutateAsync({
        id: unitForm.id,
        payload: {
          ...(unitForm.id ? {} : { code }),
          name,
          description: unitForm.description.trim(),
        },
      });
      setFeedback(`${saved.code} was ${unitForm.id ? 'updated' : 'created'}.`);
      setUnitForm(null);
    } catch (error) {
      setUnitError(getErrorMessage(error, 'Could not save this unit.'));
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
      setFeedback(`${updated.code} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setStatusTarget(null);
    } catch (error) {
      setFeedback(getErrorMessage(error, 'Could not change unit status.'));
      setStatusTarget(null);
    }
  }

  function openConversions(unit: Unit) {
    setConversionError(null);
    setConversionUnit(unit);
    setConversionFrom(unit.id);
    setConversionTo(activeUnits.find((candidate) => candidate.id !== unit.id)?.id ?? '');
    setConversionFactor('');
  }

  async function createConversion() {
    if (!conversionUnit) return;
    setConversionError(null);
    if (!conversionFrom || !conversionTo || conversionFrom === conversionTo) {
      setConversionError('Choose two different units.');
      return;
    }
    const from = units.find((unit) => unit.id === conversionFrom);
    const to = units.find((unit) => unit.id === conversionTo);
    if (!from || !to || !isActiveStatus(from.status) || !isActiveStatus(to.status)) {
      setConversionError('Both units must be active before a conversion can be created.');
      return;
    }
    if (
      !isValidDecimal(conversionFactor, { maxScale: 6 }) ||
      !isPositiveDecimal(conversionFactor, { maxScale: 6 })
    ) {
      setConversionError('Enter a positive factor with up to 6 decimal places.');
      return;
    }
    if (
      conversions.some(
        (conversion) =>
          conversion.fromUnitId === conversionFrom && conversion.toUnitId === conversionTo,
      )
    ) {
      setConversionError('This conversion already exists. Delete it before recreating it.');
      return;
    }
    try {
      await conversionMutation.mutateAsync({
        fromUnitId: conversionFrom,
        toUnitId: conversionTo,
        factor: conversionFactor.trim(),
      });
      setFeedback(`Conversion ${from.code} → ${to.code} was created.`);
      setConversionFactor('');
    } catch (error) {
      setConversionError(getErrorMessage(error, 'Could not create this conversion.'));
    }
  }

  async function deleteConversion() {
    if (!conversionToDelete) return;
    setConversionError(null);
    try {
      await deleteMutation.mutateAsync(conversionToDelete.id);
      setFeedback('Conversion removed.');
      setConversionToDelete(null);
    } catch (error) {
      setConversionError(getErrorMessage(error, 'Could not remove this conversion.'));
      setConversionToDelete(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Units of Measure" description="Units used across the catalog." />
        <EmptyState
          title="Access restricted"
          description="You need catalog view permission to see units of measure."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Units of Measure"
        description="Define units and explicit conversion factors. Conversions are never inferred."
        actions={canManage ? <Button size="sm" onClick={openCreate}>New unit</Button> : null}
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">
          {feedback}
        </Alert>
      ) : null}
      {conversionsQuery.isError ? (
        <Alert variant="warning" className="mb-4" title="Conversions unavailable">
          {getErrorMessage(conversionsQuery.error, 'Could not load conversions.')}
        </Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="unit-search" className="sr-only">Search units</Label>
            <Input
              id="unit-search"
              placeholder="Search by code or name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="unit-status" className="sr-only">Filter by status</Label>
            <Select
              id="unit-status"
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

      {unitsQuery.isPending ? <LoadingState label="Loading units…" /> : null}
      {unitsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(unitsQuery.error, 'Could not load units.')}
          onRetry={() => void unitsQuery.refetch()}
        />
      ) : null}
      {unitsQuery.isSuccess && units.length === 0 ? (
        <EmptyState
          title="No units yet"
          description="Create the first unit of measure before adding products."
          action={canManage ? <Button onClick={openCreate}>New unit</Button> : undefined}
        />
      ) : null}
      {units.length > 0 && visibleUnits.length === 0 ? (
        <NoResultsState
          onClear={() => {
            setQuery('');
            setStatusFilter('all');
          }}
        />
      ) : null}

      {visibleUnits.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Conversions</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleUnits.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell className="font-mono text-xs font-medium">{unit.code}</TableCell>
                    <TableCell>{unit.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {unit.description || '—'}
                    </TableCell>
                    <TableCell>
                      {conversionsQuery.isPending ? (
                        '…'
                      ) : (
                        <Badge variant="secondary">
                          {
                            conversions.filter(
                              (conversion) =>
                                conversion.fromUnitId === unit.id ||
                                conversion.toUnitId === unit.id,
                            ).length
                          }
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell><StatusBadge status={unit.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openConversions(unit)}>
                            Conversions
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(unit)}>
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(unit.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setStatusTarget(unit)}
                          >
                            {isActiveStatus(unit.status) ? 'Deactivate' : 'Reactivate'}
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
        open={unitForm !== null}
        onOpenChange={(open) => {
          if (!open) setUnitForm(null);
        }}
        title={unitForm?.id ? 'Edit unit' : 'New unit'}
        description="Codes are unique within the active organization."
        footer={
          <>
            <Button variant="outline" onClick={() => setUnitForm(null)}>Cancel</Button>
            <Button disabled={unitMutation.isPending} onClick={() => void saveUnit()}>
              {unitMutation.isPending ? 'Saving…' : 'Save unit'}
            </Button>
          </>
        }
      >
        {unitForm ? (
          <div className="space-y-3">
            {unitError ? <Alert variant="error">{unitError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="unit-code">Code</Label>
                <Input
                  id="unit-code"
                  value={unitForm.code}
                  disabled={Boolean(unitForm.id) || unitMutation.isPending}
                  placeholder="PCS"
                  onChange={(event) =>
                    setUnitForm({ ...unitForm, code: event.target.value.toUpperCase() })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="unit-name">Name</Label>
                <Input
                  id="unit-name"
                  value={unitForm.name}
                  disabled={unitMutation.isPending}
                  placeholder="Piece"
                  onChange={(event) => setUnitForm({ ...unitForm, name: event.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="unit-description">Description</Label>
              <Input
                id="unit-description"
                value={unitForm.description}
                disabled={unitMutation.isPending}
                placeholder="Optional"
                onChange={(event) =>
                  setUnitForm({ ...unitForm, description: event.target.value })
                }
              />
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={conversionUnit !== null}
        onOpenChange={(open) => {
          if (!open) setConversionUnit(null);
        }}
        title={conversionUnit ? `Conversions for ${conversionUnit.code}` : 'Conversions'}
        description="Only stored conversions are shown; none are inferred."
        footer={
          <Button variant="outline" onClick={() => setConversionUnit(null)}>Close</Button>
        }
      >
        {conversionError ? (
          <Alert variant="error" className="mb-3">{conversionError}</Alert>
        ) : null}
        {canManage ? (
          <div className="mb-4 space-y-3 rounded-md border p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Add conversion
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="conversion-from">From</Label>
                <Select
                  id="conversion-from"
                  value={conversionFrom}
                  onChange={(event) => setConversionFrom(event.target.value)}
                >
                  {activeUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.code}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conversion-to">To</Label>
                <Select
                  id="conversion-to"
                  value={conversionTo}
                  onChange={(event) => setConversionTo(event.target.value)}
                >
                  <option value="">Select unit</option>
                  {activeUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>{unit.code}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conversion-factor">Factor</Label>
                <Input
                  id="conversion-factor"
                  inputMode="decimal"
                  value={conversionFactor}
                  placeholder="1.000000"
                  onChange={(event) => setConversionFactor(event.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                disabled={conversionMutation.isPending}
                onClick={() => void createConversion()}
              >
                {conversionMutation.isPending ? 'Adding…' : 'Add conversion'}
              </Button>
            </div>
          </div>
        ) : null}

        {conversionsQuery.isPending ? <LoadingState label="Loading conversions…" /> : null}
        {conversionsForUnit.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No explicit conversions recorded for this unit.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Factor</TableHead>
                {canManage ? <TableHead className="text-right">Action</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {conversionsForUnit.map((conversion) => (
                <TableRow key={conversion.id}>
                  <TableCell className="font-mono text-xs">{unitName(conversion.fromUnitId)}</TableCell>
                  <TableCell className="font-mono text-xs">{unitName(conversion.toUnitId)}</TableCell>
                  <TableCell className="font-mono text-xs">{conversion.factor}</TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConversionToDelete(conversion)}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Dialog>

      <Dialog
        open={conversionToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setConversionToDelete(null);
        }}
        title="Delete this conversion?"
        description="Removing a conversion may break documents that depend on it. No replacement is inferred."
        footer={
          <>
            <Button variant="outline" onClick={() => setConversionToDelete(null)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => void deleteConversion()}
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete conversion'}
            </Button>
          </>
        }
      />

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this unit?' : 'Reactivate this unit?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'The unit cannot be selected on new products or conversions. Historical data stays readable.'
            : 'The unit can be selected on new products and conversions again.'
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
