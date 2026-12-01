import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { useForm } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { authKeys, organizationKeys } from '../../api/keys';
import { isActiveStatus, statusLabel, type Organization, type OrganizationSummary } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface ProfilePayload {
  name?: string;
  baseCurrency?: string;
  timezone?: string;
}

function StatusAction({ organization }: { organization: OrganizationSummary }) {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const active = isActiveStatus(organization.status);

  const statusMutation = useMutation({
    mutationFn: (status: 'active' | 'inactive') =>
      api.patch<Organization>(`/organizations/${encodeURIComponent(organization.id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.me });
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });

  async function confirmStatusChange() {
    setError(null);
    setSuccess(null);
    try {
      await statusMutation.mutateAsync(active ? 'inactive' : 'active');
      setSuccess(active ? 'Organization deactivated.' : 'Organization reactivated.');
      setConfirmOpen(false);
    } catch (cause) {
      setError(getErrorMessage(cause, 'Could not change organization status.'));
      setConfirmOpen(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setConfirmOpen(true)}>
          {active ? 'Deactivate' : 'Reactivate'}
        </Button>
        {success ? <span className="text-xs text-success">{success}</span> : null}
      </div>
      {statusMutation.isPending ? (
        <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner label="Changing status" />
          Saving status…
        </p>
      ) : null}
      {error ? (
        <Alert variant="error" className="mt-2">
          {error}
        </Alert>
      ) : null}
      <Dialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={active ? 'Deactivate this organization?' : 'Reactivate this organization?'}
        description={
          active
            ? 'Existing records remain available for history, but this organization can no longer be used as the active context for new work.'
            : 'Members will be able to select this organization as their active context again.'
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={active ? 'destructive' : 'default'}
              disabled={statusMutation.isPending}
              onClick={() => void confirmStatusChange()}
            >
              {statusMutation.isPending ? 'Saving…' : active ? 'Deactivate' : 'Reactivate'}
            </Button>
          </>
        }
      />
    </>
  );
}

function OrganizationProfileForm({
  organization,
  canManage,
}: {
  organization: OrganizationSummary;
  canManage: boolean;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const updateMutation = useMutation({
    mutationFn: (payload: ProfilePayload) =>
      api.patch<Organization>(`/organizations/${encodeURIComponent(organization.id)}`, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.me });
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });

  const form = useForm({
    defaultValues: {
      name: organization.name ?? '',
      baseCurrency: organization.baseCurrency ?? '',
      timezone: organization.timezone ?? '',
    },
    onSubmit: async ({ value }) => {
      setError(null);
      setSuccess(null);
      const payload: ProfilePayload = { name: value.name.trim() };
      if (value.baseCurrency.trim()) payload.baseCurrency = value.baseCurrency.trim().toUpperCase();
      if (value.timezone.trim()) payload.timezone = value.timezone.trim();
      try {
        await updateMutation.mutateAsync(payload);
        setSuccess('Organization settings saved.');
      } catch (cause) {
        setError(getErrorMessage(cause, 'Could not save organization settings.'));
      }
    },
  });

  const isSaving = updateMutation.isPending || form.state.isSubmitting;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <p className="text-xs text-muted-foreground">
          Currency and timezone are presentation defaults for new documents in this organization.
        </p>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void form.handleSubmit();
          }}
          className="space-y-4"
        >
          {error ? <Alert variant="error" title="Save failed">{error}</Alert> : null}
          {success ? <Alert variant="success" title="Settings saved">{success}</Alert> : null}

          <div className="grid gap-4 md:grid-cols-2">
            <form.Field
              name="name"
              validators={{
                onChange: ({ value }) => (value.trim() ? undefined : 'Name is required.'),
              }}
            >
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor={field.name}>Organization name</Label>
                  <Input
                    id={field.name}
                    name={field.name}
                    value={field.state.value}
                    disabled={!canManage || isSaving}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                    <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                  ) : null}
                </div>
              )}
            </form.Field>

            <div className="space-y-1.5">
              <Label htmlFor="business-identifier">Business identifier</Label>
              <Input
                id="business-identifier"
                value={organization.businessIdentifier}
                disabled
                readOnly
              />
              <p className="text-xs text-muted-foreground">
                Fixed after business transactions exist; contact an administrator if it is wrong.
              </p>
            </div>

            <form.Field
              name="baseCurrency"
              validators={{
                onChange: ({ value }) =>
                  !value.trim() || /^[A-Za-z]{3}$/.test(value.trim())
                    ? undefined
                    : 'Use a three-letter currency code, for example USD.',
              }}
            >
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor={field.name}>Base currency</Label>
                  <Input
                    id={field.name}
                    name={field.name}
                    placeholder="USD"
                    maxLength={3}
                    value={field.state.value}
                    disabled={!canManage || isSaving}
                    onChange={(event) => field.handleChange(event.target.value.toUpperCase())}
                    onBlur={field.handleBlur}
                  />
                  {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                    <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                  ) : null}
                </div>
              )}
            </form.Field>

            <form.Field name="timezone">
              {(field) => (
                <div className="space-y-1.5">
                  <Label htmlFor={field.name}>Timezone</Label>
                  <Input
                    id={field.name}
                    name={field.name}
                    placeholder="Asia/Singapore"
                    value={field.state.value}
                    disabled={!canManage || isSaving}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                  />
                  <p className="text-xs text-muted-foreground">
                    Use an IANA timezone name where available.
                  </p>
                </div>
              )}
            </form.Field>
          </div>

          {canManage ? (
            <div className="flex justify-end">
              <Button type="submit" disabled={!form.state.canSubmit || isSaving}>
                {isSaving ? (
                  <>
                    <Spinner label="Saving" />
                    Saving…
                  </>
                ) : (
                  'Save changes'
                )}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              You need organization management permission to change these settings.
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

export function OrganizationPage() {
  const { me, hasPermission, activateOrganization } = useAuth();
  const queryClient = useQueryClient();
  const organizationsQuery = useQuery({
    queryKey: organizationKeys.me,
    queryFn: () => api.get<OrganizationSummary[]>('/organizations/me'),
  });
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(
    null,
  );
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  const canManage = hasPermission('org.manage');
  const organizations = organizationsQuery.data ?? [];
  const activeOrganization = organizations.find(
    (organization) => organization.id === me?.activeOrganizationId,
  );

  async function handleActivate(organization: OrganizationSummary) {
    setFeedback(null);
    setSwitchingId(organization.id);
    try {
      await activateOrganization(organization.id);
      setFeedback({
        kind: 'success',
        message: `${organization.name} is now the active organization.`,
      });
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: getErrorMessage(error, 'Could not activate this organization.'),
      });
    } finally {
      setSwitchingId(null);
      await queryClient.invalidateQueries({ queryKey: organizationKeys.me });
    }
  }

  return (
    <div>
      <PageHeader
        title="Organization"
        description="Manage the business context used by this workspace."
        actions={
          canManage ? (
            <Link
              to="/settings/organizations/new"
              className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              New organization
            </Link>
          ) : null
        }
      />

      {feedback ? (
        <Alert
          variant={feedback.kind}
          className="mb-4"
          title={feedback.kind === 'success' ? 'Done' : 'Action failed'}
        >
          {feedback.message}
        </Alert>
      ) : null}

      {organizationsQuery.isPending ? <LoadingState label="Loading organizations…" /> : null}
      {organizationsQuery.isError ? (
        <ErrorState
          message={getErrorMessage(organizationsQuery.error, 'Could not load organizations.')}
          onRetry={() => void organizationsQuery.refetch()}
        />
      ) : null}
      {organizationsQuery.isSuccess && organizations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You do not have access to any organization.
            {canManage ? (
              <div className="mt-3">
                <Link
                  to="/settings/organizations/new"
                  className="font-medium text-primary underline underline-offset-4"
                >
                  Create an organization
                </Link>
              </div>
            ) : (
              <p className="mt-3">Contact an administrator for membership.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {activeOrganization ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Active organization:</span>
            <span className="font-semibold">{activeOrganization.name}</span>
            <Badge variant={isActiveStatus(activeOrganization.status) ? 'success' : 'warning'}>
              {statusLabel(activeOrganization.status)}
            </Badge>
          </div>

          <OrganizationProfileForm key={activeOrganization.id} organization={activeOrganization} canManage={canManage} />

          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle>Status</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Only an active organization can be used for new work.
                </p>
              </CardHeader>
              <CardContent>
                <StatusAction organization={activeOrganization} />
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {organizations.length > 0 ? (
        <Card className="mt-5">
          <CardHeader>
            <CardTitle>Your organizations</CardTitle>
          </CardHeader>
          <CardContent className="px-0 py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Business identifier</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {organizations.map((organization) => {
                  const isActive = organization.id === activeOrganization?.id;
                  return (
                    <TableRow key={organization.id}>
                      <TableCell className="font-medium">{organization.name}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {organization.businessIdentifier}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={isActiveStatus(organization.status) ? 'success' : 'warning'}
                        >
                          {statusLabel(organization.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {isActive ? (
                          <span className="text-xs text-muted-foreground">Active context</span>
                        ) : isActiveStatus(organization.status) ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={switchingId !== null}
                            onClick={() => void handleActivate(organization)}
                          >
                            {switchingId === organization.id ? <Spinner label="Activating" /> : null}
                            Activate
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Inactive</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {!organizationsQuery.isPending && !organizationsQuery.isError && !activeOrganization && organizations.length > 0 ? (
        <Card className="mt-5">
          <CardContent className="py-6 text-sm text-muted-foreground">
            None of your organizations is currently active. Select one above or contact an
            administrator.
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
