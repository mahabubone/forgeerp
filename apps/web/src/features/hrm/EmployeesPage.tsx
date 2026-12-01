import { Badge, Button, Card, CardContent, Input, Label, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../../components/StateViews';

interface Employee { id: string; code: string; name: string; department: string | null; title: string | null; status: string; }

export function EmployeesPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canManage = hasPermission(PERMISSION.hrmManage);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ['hrm', 'employees'],
    queryFn: () => api.get<Employee[]>('/employees'),
  });
  const create = useMutation({
    mutationFn: () => api.post('/employees', { code, name, department }),
    onSuccess: async () => { setError(null); setCode(''); setName(''); setDepartment(''); await queryClient.invalidateQueries({ queryKey: ['hrm', 'employees'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const toggle = useMutation({
    mutationFn: (employee: Employee) => api.patch(`/employees/${employee.id}`, { status: employee.status === 'active' ? 'inactive' : 'active' }),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['hrm', 'employees'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (list.isPending) return <LoadingState label="Loading employees" />;
  if (list.error) return <ErrorState message={getErrorMessage(list.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Employees" description="Lite HR records. No payroll or statutory computation." />
      {error && <p className="text-sm text-destructive">{error}</p>}

      {canManage && (
        <Card>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <div><Label htmlFor="emp-code">Code</Label><Input id="emp-code" value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div><Label htmlFor="emp-name">Name</Label><Input id="emp-name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label htmlFor="emp-dept">Department</Label><Input id="emp-dept" value={department} onChange={(e) => setDepartment(e.target.value)} /></div>
            <div className="flex items-end"><Button disabled={!code.trim() || name.trim().length < 2} onClick={() => create.mutate()}>Add employee</Button></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {list.data.length === 0 ? (
            <EmptyState title="No employees" description="Employee records will appear here." />
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Department</TableHead><TableHead>Status</TableHead>{canManage && <TableHead />}</TableRow></TableHeader>
              <TableBody>
                {list.data.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.code}</TableCell>
                    <TableCell>{employee.name}</TableCell>
                    <TableCell>{employee.department ?? '—'}</TableCell>
                    <TableCell><Badge variant={employee.status === 'active' ? 'success' : 'outline'}>{employee.status}</Badge></TableCell>
                    {canManage && <TableCell><Button size="sm" variant="outline" onClick={() => toggle.mutate(employee)}>{employee.status === 'active' ? 'Deactivate' : 'Reactivate'}</Button></TableCell>}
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