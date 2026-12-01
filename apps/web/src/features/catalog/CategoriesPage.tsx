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
import { catalogKeys } from '../../api/keys';
import { isActiveStatus, statusLabel, type Category } from '../../api/types';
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

interface CategoryFormState {
  id: string | null;
  code: string;
  name: string;
  description: string;
}

export function CategoriesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canView = hasPermission([PERMISSION.productView, PERMISSION.productManage]);
  const canManage = hasPermission(PERMISSION.productManage);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState<CategoryFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusTarget, setStatusTarget] = useState<Category | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: catalogKeys.categories,
    queryFn: () => api.get<Category[]>('/categories'),
    enabled: canView,
  });
  const categories = categoriesQuery.data ?? [];

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string | null; payload: Record<string, unknown> }) =>
      id
        ? api.patch<Category>(`/categories/${encodeURIComponent(id)}`, payload)
        : api.post<Category>('/categories', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.categories });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      api.patch<Category>(`/categories/${encodeURIComponent(id)}`, { status }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: catalogKeys.categories });
    },
  });

  const visible = categories.filter((category) => {
    if (statusFilter === 'active' && !isActiveStatus(category.status)) return false;
    if (statusFilter === 'inactive' && isActiveStatus(category.status)) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${category.code} ${category.name}`.toLowerCase().includes(needle);
  });

  async function save() {
    if (!form) return;
    setFormError(null);
    setFeedback(null);
    const code = form.code.trim().toUpperCase();
    const name = form.name.trim();
    if (!code || !name) {
      setFormError('Code and name are required.');
      return;
    }
    if (
      !form.id &&
      categories.some((category) => category.code.trim().toUpperCase() === code)
    ) {
      setFormError('That category code already exists in this organization.');
      return;
    }
    try {
      const saved = await saveMutation.mutateAsync({
        id: form.id,
        payload: {
          ...(form.id ? {} : { code }),
          name,
          description: form.description.trim(),
        },
      });
      setFeedback(`${saved.name} was ${form.id ? 'updated' : 'created'}.`);
      setForm(null);
    } catch (error) {
      setFormError(getErrorMessage(error, 'Could not save this category.'));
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
      setFeedback(getErrorMessage(error, 'Could not change category status.'));
      setStatusTarget(null);
    }
  }

  if (!canView) {
    return (
      <div>
        <PageHeader title="Categories" description="Grouping for catalog products." />
        <EmptyState
          title="Access restricted"
          description="You need catalog view permission to see categories."
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group products for browsing and reporting."
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setFormError(null);
                setForm({ id: null, code: '', name: '', description: '' });
              }}
            >
              New category
            </Button>
          ) : null
        }
      />

      {feedback ? (
        <Alert variant="success" className="mb-4" title="Done">{feedback}</Alert>
      ) : null}

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 py-3">
          <div className="w-full max-w-xs space-y-1">
            <Label htmlFor="category-search" className="sr-only">Search categories</Label>
            <Input
              id="category-search"
              placeholder="Search by code or name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="w-40 space-y-1">
            <Label htmlFor="category-status" className="sr-only">Filter by status</Label>
            <Select
              id="category-status"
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

      {categoriesQuery.isPending ? <LoadingState label="Loading categories…" /> : null}
      {categoriesQuery.isError ? (
        <ErrorState
          message={getErrorMessage(categoriesQuery.error, 'Could not load categories.')}
          onRetry={() => void categoriesQuery.refetch()}
        />
      ) : null}
      {categoriesQuery.isSuccess && categories.length === 0 ? (
        <EmptyState
          title="No categories yet"
          description="Categories are optional, but they make larger catalogs easier to browse."
          action={
            canManage ? (
              <Button onClick={() => setForm({ id: null, code: '', name: '', description: '' })}>
                New category
              </Button>
            ) : undefined
          }
        />
      ) : null}
      {categories.length > 0 && visible.length === 0 ? (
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
                  <TableHead>Description</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="font-mono text-xs font-medium">{category.code}</TableCell>
                    <TableCell>{category.name}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {category.description || '—'}
                    </TableCell>
                    <TableCell><StatusBadge status={category.status} /></TableCell>
                    {canManage ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setFormError(null);
                              setForm({
                                id: category.id,
                                code: category.code,
                                name: category.name,
                                description: category.description ?? '',
                              });
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant={isActiveStatus(category.status) ? 'outline' : 'ghost'}
                            size="sm"
                            onClick={() => setStatusTarget(category)}
                          >
                            {isActiveStatus(category.status) ? 'Deactivate' : 'Reactivate'}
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
        title={form?.id ? 'Edit category' : 'New category'}
        description="Codes are unique within the active organization."
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button disabled={saveMutation.isPending} onClick={() => void save()}>
              {saveMutation.isPending ? 'Saving…' : 'Save category'}
            </Button>
          </>
        }
      >
        {form ? (
          <div className="space-y-3">
            {formError ? <Alert variant="error">{formError}</Alert> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="category-code">Code</Label>
                <Input
                  id="category-code"
                  value={form.code}
                  disabled={Boolean(form.id) || saveMutation.isPending}
                  placeholder="RAW"
                  onChange={(event) =>
                    setForm({ ...form, code: event.target.value.toUpperCase() })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="category-name">Name</Label>
                <Input
                  id="category-name"
                  value={form.name}
                  disabled={saveMutation.isPending}
                  placeholder="Raw materials"
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="category-description">Description</Label>
              <Input
                id="category-description"
                value={form.description}
                disabled={saveMutation.isPending}
                placeholder="Optional"
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
          </div>
        ) : null}
      </Dialog>

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open) setStatusTarget(null);
        }}
        title={statusTarget && isActiveStatus(statusTarget.status) ? 'Deactivate this category?' : 'Reactivate this category?'}
        description={
          statusTarget && isActiveStatus(statusTarget.status)
            ? 'Inactive categories cannot be selected on new products. Existing products and history remain unchanged.'
            : 'The category can be selected on new products again.'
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
