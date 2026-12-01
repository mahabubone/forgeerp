import { Card, CardContent, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../api/client';
import type { ProductionOutput } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useManufacturingLookups } from './lookups';

export function ProductionOutputsPage() {
  const lookups = useManufacturingLookups();
  const outputs = useQuery({
    queryKey: ['manufacturing', 'production-outputs'],
    queryFn: () => api.get<ProductionOutput[]>('/work-orders/outputs'),
  });

  if (outputs.isPending || lookups.isLoading) return <LoadingState label="Loading production outputs" />;
  if (outputs.error) return <ErrorState message={getErrorMessage(outputs.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Production Outputs" description="Review finished goods produced by work orders." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Work order</TableHead><TableHead>Quantity</TableHead><TableHead>Warehouse</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
            <TableBody>
              {outputs.data.map((output) => (
                <TableRow key={output.id}>
                  <TableCell className="font-medium">{output.workOrderId}</TableCell>
                  <TableCell>{output.quantity}</TableCell>
                  <TableCell>{lookups.warehouses.find((w) => w.id === output.outputWarehouseId)?.name ?? output.outputWarehouseId}</TableCell>
                  <TableCell>{new Date(output.outputDate).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}