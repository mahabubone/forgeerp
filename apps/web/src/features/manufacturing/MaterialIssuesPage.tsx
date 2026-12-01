import { Badge, Card, CardContent, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../api/client';
import type { MaterialIssue } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useManufacturingLookups } from './lookups';

export function MaterialIssuesPage() {
  const lookups = useManufacturingLookups();
  const issues = useQuery({
    queryKey: ['manufacturing', 'material-issues'],
    queryFn: () => api.get<MaterialIssue[]>('/material-issues'),
  });

  if (issues.isPending || lookups.isLoading) return <LoadingState label="Loading material issues" />;
  if (issues.error) return <ErrorState message={getErrorMessage(issues.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Material Issues" description="Trace materials issued to work orders." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Work order</TableHead><TableHead>Warehouse</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {issues.data.map((issue) => (
                <TableRow key={issue.id}>
                  <TableCell className="font-medium">{issue.number}</TableCell>
                  <TableCell>{issue.workOrderId}</TableCell>
                  <TableCell>{lookups.warehouses.find((w) => w.id === issue.warehouseId)?.name ?? issue.warehouseId}</TableCell>
                  <TableCell>{new Date(issue.issueDate).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant="success">{issue.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}