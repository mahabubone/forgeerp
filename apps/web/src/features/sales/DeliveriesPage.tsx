import { Badge, Card, CardContent, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../api/client';
import type { Delivery } from '../../api/types';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useSalesLookups } from './lookups';

export function DeliveriesPage() {
  const lookups = useSalesLookups();
  const deliveries = useQuery({
    queryKey: ['sales', 'deliveries'],
    queryFn: () => api.get<Delivery[]>('/deliveries'),
  });

  if (deliveries.isPending || lookups.isLoading) return <LoadingState label="Loading deliveries" />;
  if (deliveries.error) return <ErrorState message={getErrorMessage(deliveries.error)} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Deliveries" description="Review customer deliveries and fulfillment status." />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Sales order</TableHead><TableHead>Warehouse</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {deliveries.data.map((delivery) => (
                <TableRow key={delivery.id}>
                  <TableCell className="font-medium">{delivery.number}</TableCell>
                  <TableCell>{delivery.salesOrderId}</TableCell>
                  <TableCell>{lookups.warehouses.find((w) => w.id === delivery.warehouseId)?.name ?? delivery.warehouseId}</TableCell>
                  <TableCell>{new Date(delivery.deliveryDate).toLocaleDateString()}</TableCell>
                  <TableCell><Badge variant={delivery.status === 'POSTED' ? 'success' : 'outline'}>{delivery.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}