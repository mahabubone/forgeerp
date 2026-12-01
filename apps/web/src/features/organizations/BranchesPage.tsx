import {
  Badge,
  Button,
  Card,
  CardContent,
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
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Branch {
  id: string;
  code: string;
  name: string;
  legalEntityReference: string | null;
  isDefault: boolean;
  status: string;
}

export function BranchesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.orgManage);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['org', 'branches'],
    queryFn: () => api.get<Branch[]>('/branches'),
  });

  const create = useMutation({
    mutationFn: () => api.post<Branch>('/branches', { code, name }),
    onSuccess: async () => {
      setError(null);
      setCode('');
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['org', 'branches'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  const toggle = useMutation({
    mutationFn: (branch: Branch) =>
      api.patch<Branch>(`/branches/${branch.id}`, {
        status: branch.status === 'active' ? 'inactive' : 'active',
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org', 'branches'] });
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading branches" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Branches"
        description="Sub-units of the organization. Documents default to the default branch."
      />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label htmlFor="branch-code">Code</Label>
              <Input id="branch-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="EAST" />
            </div>
            <div>
              <Label htmlFor="branch-name">Name</Label>
              <Input id="branch-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="East Branch" />
            </div>
            <div className="flex items-end">
              <Button
                disabled={!code.trim() || name.trim().length < 2}
                onClick={() => create.mutate()}
              >
                Add branch
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No branches" description="Create a branch to separate documents and stock by sub-unit." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage && <TableHead />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((branch) => (
                  <TableRow key={branch.id}>
                    <TableCell className="font-medium">{branch.code}</TableCell>
                    <TableCell>{branch.name}</TableCell>
                    <TableCell>
                      {branch.isDefault ? <Badge variant="secondary">Default</Badge> : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={branch.status === 'active' ? 'success' : 'outline'}>
                        {branch.status}
                      </Badge>
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        {!branch.isDefault && (
                          <Button size="sm" variant="outline" onClick={() => toggle.mutate(branch)}>
                            {branch.status === 'active' ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}