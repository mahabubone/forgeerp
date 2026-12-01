import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Label,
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
import { authKeys, roleKeys } from '../../api/keys';
import { isActiveStatus, statusLabel, type Role } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION_GROUPS } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface RoleFormState {
  roleId: string | null;
  name: string;
  description: string;
  permissions: string[];
}

const EMPTY_FORM: RoleFormState = {
  roleId: null,
  name: '',
  description: '',
  permissions: [],
};

export function RolesPage() {
  const { hasPermission, permissions: ownPermissions } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(['role.view', 'role.manage']);
  const canManage = hasPermission('role.manage');

  const rolesQuery = useQuery({
    queryKey: roleKeys.all,
    queryFn: () => api.get<Role[]>('/roles'),
    enabled: canView,
  });

  const [form, setForm] = useState<RoleFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Role | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const roles = rolesQuery.data ?? [];
  const ownPermissionSet = new Set(ownPermissions);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: roleKeys.all });
    await queryClient.invalidateQueries({ queryKey: authKeys.me });
  }

  const saveMutation = useMutation({
    mutationFn: ({ roleId, payload }: { roleId: string | null; payload: Record<string, unknown> }) =>
      roleId
        ? api.patch<Role>(`/roles/${encodeURIComponent(roleId)}`, payload)
        : api.post<Role>('/roles', payload),
    onSuccess: refresh,
  });

  const statusMutation = useMutation({
    mutationFn: ({ roleId, status }: { roleId: string; status: 'active' | 'inactive' }) =>
      api.patch<Role>(`/roles/${encodeURIComponent(roleId)}`, { status }),
    onSuccess: refresh,
  });

  function openCreate() {
    setFormError(null);
    setSuccess(null);
    setForm({ ...EMPTY_FORM, permissions: [] });
  }

  function openEdit(role: Role) {
    setFormError(null);
    setSuccess(null);
    setForm({
      roleId: role.id,
      name: role.name,
      description: role.description ?? '',
      permissions: [...role.permissions],
    });
  }

  async function handleSave() {
    if (!form) return;
    setFormError(null);
    setSuccess(null);
    if (!form.name.trim()) {
      setFormError('Role name is required.');
      return;
    }
    try {
      const saved = await saveMutation.mutateAsync({
        roleId: form.roleId,
        payload: {
          name: form.name.trim(),
          description: form.description.trim(),
          permissions: form.permissions,
        },
      });
      setSuccess(`${saved.name} was ${form.roleId ? 'updated' : 'created'}.`);
      setForm(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save this role.'));
    }
  }

  async function handleStatusChange() {
    if (!statusTarget) return;
    setStatusError(null);
    setSuccess(null);
    const nextStatus = isActiveStatus(statusTarget.status) ? 'inactive' : 'active';
    try {
      const updated = await statusMutation.mutateAsync({
        roleId: statusTarget.id,
        status: nextStatus,
      });
      setSuccess(`${updated.name} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setStatusTarget(null);
    } catch (error) {
      setStatusError(getErrorMessage(error, 'Could not change this role status.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Roles" description="Permission sets used in this organization." />
        <EmptyState
          title="Access restricted"
          description="You need permission to view roles in this organization."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Roles"
        description="Permission sets assigned to members of the active organization."
        actions={canManage ? <Button size="sm" onClick={openCreate}>New role</Button> : null}
      />

      {success ? (
        <Alert variant="success" className="mb-4" title="Saved">
          {success}
        </Alert>
      ) : null}
      {statusError ? (
        <Alert variant="error" className="mb-4" title="Action failed">
          {statusError}
        </Alert>
      ) : null}
      {canManage ? (
        <p className="mb-4 text-xs text-muted-foreground">
          Membership and role changes are enforced by the server. You can only grant permissions you
          hold yourself.
        </p>
      ) : null}

      {rolesQuery.isPending ? <LoadingState label="Loading roles…" /> : null}
      {rolesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(rolesQuery.error, 'Could not load roles.')}
          onRetry={() => void rolesQuery.refetch()}
        />
      ) : null}
      {rolesQuery.isSuccess && roles.length === 0 ? (
        <EmptyState
          title="No roles yet"
          description="Create the first role with a grouped permission set."
          action={canManage ? <Button onClick={openCreate}>New role</Button> : undefined}
        />
      ) : null}

      {roles.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Permissions</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">{role.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {role.description || '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{role.permissions.length} granted</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={isActiveStatus(role.status) ? 'success' : 'warning'}>
                        {statusLabel(role.status)}
                      </Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(role)}>
                            Edit permissions
                          </Button>
                          <Button
                            variant={isActiveStatus(role.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => {
                              setStatusError(null);
                              setStatusTarget(role);
                            }}
                          >
                            {isActiveStatus(role.status) ? 'Deactivate' : 'Reactivate'}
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
          if (!open) setForm(null);
        }}
        title={form?.roleId ? 'Edit role' : 'Create role'}
        description="Grouped permissions determine what members with this role can do."
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancel
            </Button>
            <Button disabled={saveMutation.isPending} onClick={() => void handleSave()}>
              {saveMutation.isPending ? 'Saving…' : 'Save role'}
            </Button>
          </>
        }
      >
        {form ? (
          <div className="space-y-4">
            {formError ? <Alert variant="error">{formError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="role-name">Role name</Label>
                <Input
                  id="role-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-description">Description</Label>
                <Input
                  id="role-description"
                  value={form.description}
                  placeholder="Optional"
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
              </div>
            </div>

            <div className="space-y-3">
              {PERMISSION_GROUPS.map((group) => (
                <fieldset key={group.label} className="space-y-2">
                  <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </legend>
                  {group.permissions.map((permission) => {
                    const checked = form.permissions.includes(permission.value);
                    const selectable = ownPermissionSet.has(permission.value);
                    return (
                      <label
                        key={permission.value}
                        className={`flex items-start gap-2 text-sm ${selectable ? '' : 'opacity-60'}`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                          checked={checked}
                          disabled={!selectable || saveMutation.isPending}
                          onChange={(event) =>
                            setForm({
                              ...form,
                              permissions: event.target.checked
                                ? [...form.permissions, permission.value]
                                : form.permissions.filter((value) => value !== permission.value),
                            })
                          }
                        />
                        <span>
                          <span className="block font-medium">{permission.label}</span>
                          {permission.description ? (
                            <span className="block text-xs text-muted-foreground">
                              {permission.description}
                            </span>
                          ) : null}
                          {!selectable && checked ? (
                            <span className="block text-xs text-warning">
                              Held by another administrator; the server controls changes.
                            </span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this role?' : 'Reactivate this role?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'Members granted permissions only by this role will lose those permissions immediately.'
            : 'Members will regain permissions granted by this role.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setStatusTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={statusTarget && isActiveStatus(statusTarget.status) ? 'destructive' : 'default'}
              disabled={statusMutation.isPending}
              onClick={() => void handleStatusChange()}
            >
              {statusMutation.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </>
        }
      />
    </div>
  );
}
