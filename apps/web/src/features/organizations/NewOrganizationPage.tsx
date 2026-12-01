import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Spinner,
} from '@forgerp/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { authKeys, organizationKeys } from '../../api/keys';
import type { Organization } from '../../api/types';
import { PageHeader } from '../../components/StateViews';

interface CreatePayload {
  name: string;
  businessIdentifier: string;
  baseCurrency: string;
  timezone: string;
}

export function NewOrganizationPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Organization | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: CreatePayload) => api.post<Organization>('/organizations', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.all });
      await queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
  });

  const form = useForm({
    defaultValues: {
      name: '',
      businessIdentifier: '',
      baseCurrency: '',
      timezone: '',
    },
    onSubmit: async ({ value }) => {
      setError(null);
      setCreated(null);
      try {
        const organization = await createMutation.mutateAsync({
          name: value.name.trim(),
          businessIdentifier: value.businessIdentifier.trim(),
          baseCurrency: value.baseCurrency.trim().toUpperCase(),
          timezone: value.timezone.trim(),
        });
        setCreated(organization);
        form.reset();
      } catch (cause) {
        setError(getErrorMessage(cause, 'Could not create the organization.'));
      }
    },
  });

  const isSaving = createMutation.isPending || form.state.isSubmitting;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New organization"
        description="Create a separate business context with its own settings and data."
      />

      {error ? <Alert variant="error" title="Creation failed" className="mb-4">{error}</Alert> : null}
      {created ? (
        <Alert variant="success" title="Organization created" className="mb-4">
          <span>{created.name} is ready. Select it in the organization selector to work in it.</span>{' '}
          <Link
            to="/settings/organization"
            className="font-medium underline underline-offset-4"
          >
            Go to organization settings
          </Link>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Organization profile</CardTitle>
          <p className="text-xs text-muted-foreground">
            The business identifier must be unique across all organizations and cannot be changed
            after transactions exist.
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
                      disabled={isSaving}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                    />
                    {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                      <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                    ) : null}
                  </div>
                )}
              </form.Field>

              <form.Field
                name="businessIdentifier"
                validators={{
                  onChange: ({ value }) =>
                    value.trim() ? undefined : 'Business identifier is required.',
                }}
              >
                {(field) => (
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>Business identifier</Label>
                    <Input
                      id={field.name}
                      name={field.name}
                      placeholder="REG-0001"
                      value={field.state.value}
                      disabled={isSaving}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                    />
                    {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                      <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                    ) : null}
                  </div>
                )}
              </form.Field>

              <form.Field
                name="baseCurrency"
                validators={{
                  onChange: ({ value }) =>
                    /^[A-Za-z]{3}$/.test(value.trim())
                      ? undefined
                      : 'Enter a three-letter currency code, for example USD.',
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
                      disabled={isSaving}
                      onChange={(event) => field.handleChange(event.target.value.toUpperCase())}
                      onBlur={field.handleBlur}
                    />
                    {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                      <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                    ) : null}
                  </div>
                )}
              </form.Field>

              <form.Field
                name="timezone"
                validators={{
                  onChange: ({ value }) => (value.trim() ? undefined : 'Timezone is required.'),
                }}
              >
                {(field) => (
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>Timezone</Label>
                    <Input
                      id={field.name}
                      name={field.name}
                      placeholder="Asia/Singapore"
                      value={field.state.value}
                      disabled={isSaving}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onBlur={field.handleBlur}
                    />
                    {field.state.meta.isTouched && field.state.meta.errors.length > 0 ? (
                      <p className="text-xs text-destructive">{String(field.state.meta.errors[0])}</p>
                    ) : null}
                  </div>
                )}
              </form.Field>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Link
                to="/settings/organization"
                className="inline-flex h-9 items-center rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </Link>
              <Button type="submit" disabled={!form.state.canSubmit || isSaving}>
                {isSaving ? (
                  <>
                    <Spinner label="Creating" />
                    Creating…
                  </>
                ) : (
                  'Create organization'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
