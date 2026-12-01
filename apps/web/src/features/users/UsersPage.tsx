import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  Input,
  Label,
  Spinner,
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
import { authKeys, organizationKeys, roleKeys } from '../../api/keys';
import { isActiveStatus, statusLabel, type Member, type Role } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

function RoleCheckboxList({
  roles,
  selected,
  onChange,
  disabled,
}: {
  roles: Role[];
  selected: string[];
  onChange: (roleIds: string[]) => void;
  disabled?: boolean;
}) {
  if (roles.length === 0) {
    return <p className="text-sm text-muted-foreground">No roles are available yet.</p>;
  }
  return (
    <fieldset disabled={disabled} className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3">
      <legend className="sr-only">Roles</legend>
      {roles.map((role) => (
        <label key={role.id} className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
            checked={selected.includes(role.id)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...selected, role.id]
                  : selected.filter((id) => id !== role.id),
              )
            }
          />
          <span>
            <span className="block font-medium">{role.name}</span>
            {role.description ? (
              <span className="block text-xs text-muted-foreground">{role.description}</span>
            ) : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function formatJoined(createdAt: string): string {
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
}

export function UsersPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission(['user.view', 'user.manage']);
  const canManage = hasPermission('user.manage');

  const membersQuery = useQuery({
    queryKey: organizationKeys.members,
    queryFn: () => api.get<Member[]>('/organizations/me/members'),
    enabled: canView,
  });
  const rolesQuery = useQuery({
    queryKey: roleKeys.all,
    queryFn: () => api.get<Role[]>('/roles'),
    enabled: canView,
  });

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const [rolesTarget, setRolesTarget] = useState<Member | null>(null);
  const [rolesSelection, setRolesSelection] = useState<string[]>([]);
  const [rolesError, setRolesError] = useState<string | null>(null);

  const [statusTarget, setStatusTarget] = useState<Member | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const members = membersQuery.data ?? [];
  const roles = rolesQuery.data ?? [];

  const inviteMutation = useMutation({
    mutationFn: (payload: { email: string; roleIds: string[] }) =>
      api.post<Member>('/organizations/me/members', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.members });
    },
  });

  const rolesMutation = useMutation({
    mutationFn: ({ userId, roleIds }: { userId: string; roleIds: string[] }) =>
      api.patch<Member>(`/organizations/me/members/${encodeURIComponent(userId)}/roles`, {
        roleIds,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.members });
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: 'active' | 'inactive' }) =>
      api.patch<Member>(`/organizations/me/members/${encodeURIComponent(userId)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.members });
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });

  async function handleInvite() {
    setInviteError(null);
    setInviteSuccess(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim())) {
      setInviteError('Enter a valid email address for an existing user.');
      return;
    }
    try {
      const invited = await inviteMutation.mutateAsync({
        email: inviteEmail.trim(),
        roleIds: inviteRoleIds,
      });
      setInviteSuccess(`${invited.email} was invited.`);
      setInviteEmail('');
      setInviteRoleIds([]);
      setInviteOpen(false);
    } catch (error) {
      setInviteError(getErrorMessage(error, 'Could not invite this user.'));
    }
  }

  async function handleAssignRoles() {
    if (!rolesTarget) return;
    setRolesError(null);
    setActionSuccess(null);
    try {
      await rolesMutation.mutateAsync({ userId: rolesTarget.userId, roleIds: rolesSelection });
      setActionSuccess(`Roles updated for ${rolesTarget.fullName || rolesTarget.email}.`);
      setRolesTarget(null);
    } catch (error) {
      setRolesError(getErrorMessage(error, 'Could not update roles.'));
    }
  }

  async function handleStatusChange() {
    if (!statusTarget) return;
    setStatusError(null);
    setActionSuccess(null);
    const nextStatus = isActiveStatus(statusTarget.status) ? 'inactive' : 'active';
    try {
      const updated = await statusMutation.mutateAsync({
        userId: statusTarget.userId,
        status: nextStatus,
      });
      setActionSuccess(`${updated.email} is now ${statusLabel(updated.status).toLowerCase()}.`);
      setStatusTarget(null);
    } catch (error) {
      setStatusError(getErrorMessage(error, 'Could not update this membership.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Users" description="Members of the active organization." />
        <EmptyState
          title="Access restricted"
          description="You need permission to view members of this organization."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Users"
        description="Members of the active organization, their roles and access status."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setInviteError(null);
                setInviteSuccess(null);
                setInviteOpen(true);
              }}
            >
              Invite member
            </Button>
          ) : null
        }
      />

      {inviteSuccess ? (
        <Alert variant="success" className="mb-4" title="Invitation sent">
          {inviteSuccess}
        </Alert>
      ) : null}
      {actionSuccess ? (
        <Alert variant="success" className="mb-4" title="Membership updated">
          {actionSuccess}
        </Alert>
      ) : null}
      {statusError || rolesError ? (
        <Alert variant="error" className="mb-4" title="Action failed">
          {statusError ?? rolesError}
        </Alert>
      ) : null}
      {rolesQuery.isError ? (
        <Alert variant="warning" className="mb-4" title="Roles unavailable">
          {getErrorMessage(rolesQuery.error, 'Could not load roles for assignment.')}
        </Alert>
      ) : null}

      {membersQuery.isPending ? <LoadingState label="Loading members…" /> : null}
      {membersQuery.isError ? (
        <ErrorState
          message={getErrorMessage(membersQuery.error, 'Could not load members.')}
          onRetry={() => void membersQuery.refetch()}
        />
      ) : null}
      {membersQuery.isSuccess && members.length === 0 ? (
        <EmptyState
          title="No members yet"
          description="Invite an existing user to give them access to this organization."
          action={
            canManage ? <Button onClick={() => setInviteOpen(true)}>Invite member</Button> : undefined
          }
        />
      ) : null}

      {members.length > 0 ? (
        <Card>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <span className="block font-medium">{member.fullName}</span>
                      <span className="block text-xs text-muted-foreground">{member.email}</span>
                    </TableCell>
                    <TableCell>
                      {member.roles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No roles</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {member.roles.map((role) => (
                            <Badge key={role.id} variant="secondary">
                              {role.name}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={isActiveStatus(member.status) ? 'success' : 'warning'}>
                        {statusLabel(member.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatJoined(member.createdAt)}
                    </TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={rolesQuery.isPending || rolesMutation.isPending}
                            onClick={() => {
                              setRolesError(null);
                              setRolesSelection(member.roles.map((role) => role.id));
                              setRolesTarget(member);
                            }}
                          >
                            Edit roles
                          </Button>
                          <Button
                            variant={isActiveStatus(member.status) ? 'outline' : 'ghost'}
                            size="sm"
                            disabled={statusMutation.isPending}
                            onClick={() => {
                              setStatusError(null);
                              setStatusTarget(member);
                            }}
                          >
                            {isActiveStatus(member.status) ? 'Deactivate' : 'Reactivate'}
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
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Invite a member"
        description="Invite an existing user account to the active organization."
        footer={
          <>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button disabled={inviteMutation.isPending} onClick={() => void handleInvite()}>
              {inviteMutation.isPending ? 'Inviting…' : 'Invite member'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {inviteError ? <Alert variant="error">{inviteError}</Alert> : null}
          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              placeholder="existing.user@company.com"
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              The user account must already exist. Members without roles have no permissions.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Roles</Label>
            {rolesQuery.isPending ? <Spinner label="Loading roles" /> : null}
            <RoleCheckboxList
              roles={roles}
              selected={inviteRoleIds}
              onChange={setInviteRoleIds}
              disabled={inviteMutation.isPending}
            />
          </div>
        </div>
      </Dialog>

      <Dialog
        open={rolesTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRolesTarget(null);
        }}
        title="Assign roles"
        description={
          rolesTarget ? `Choose roles for ${rolesTarget.fullName || rolesTarget.email}.` : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setRolesTarget(null)}>
              Cancel
            </Button>
            <Button disabled={rolesMutation.isPending} onClick={() => void handleAssignRoles()}>
              {rolesMutation.isPending ? 'Saving…' : 'Save roles'}
            </Button>
          </>
        }
      >
        {rolesError ? <Alert variant="error" className="mb-3">{rolesError}</Alert> : null}
        <RoleCheckboxList
          roles={roles}
          selected={rolesSelection}
          onChange={setRolesSelection}
          disabled={rolesMutation.isPending}
        />
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate membership?' : 'Reactivate membership?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? `${statusTarget.email} will immediately lose access to this organization. Historical records remain intact.`
            : `${statusTarget?.email ?? 'This user'} will be able to select this organization again.`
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
