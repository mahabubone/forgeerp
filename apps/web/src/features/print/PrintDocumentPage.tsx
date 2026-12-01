import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../api/client';
import { ErrorState, LoadingState } from '../../components/StateViews';

interface PrintLine {
  productId: string;
  quantity: string;
  unitPrice?: string;
  lineTotal?: string;
}
interface PrintDoc {
  id: string;
  number: string;
  status: string;
  orderDate?: string;
  deliveryDate?: string;
  receiptDate?: string;
  invoiceDate?: string;
  creditDate?: string;
  returnDate?: string;
  customerId?: string;
  supplierId?: string;
  total?: string;
  reason?: string;
  lines?: PrintLine[];
}

const ENDPOINTS: Record<string, string> = {
  sales_order: '/sales-orders',
  delivery: '/deliveries',
  goods_receipt: '/goods-receipts',
  sales_invoice: '/sales-invoices',
  credit_note: '/credit-notes',
  supplier_bill: '/supplier-bills',
};

const LABELS: Record<string, string> = {
  sales_order: 'Sales Order',
  delivery: 'Delivery Note',
  goods_receipt: 'Goods Receipt',
  sales_invoice: 'Sales Invoice',
  credit_note: 'Credit Note',
  supplier_bill: 'Supplier Bill',
};

function docDate(doc: PrintDoc): string {
  const value =
    doc.orderDate ?? doc.deliveryDate ?? doc.receiptDate ?? doc.invoiceDate ?? doc.creditDate ?? doc.returnDate;
  return value ? new Date(value).toLocaleDateString() : '—';
}

export function PrintDocumentPage({ docType, id }: { docType: string; id: string }) {
  const endpoint = ENDPOINTS[docType];
  const label = LABELS[docType] ?? 'Document';

  const query = useQuery({
    queryKey: ['print', docType, id],
    queryFn: () => api.get<PrintDoc>(`${endpoint}/${id}`),
    enabled: Boolean(endpoint),
  });

  if (!endpoint) return <ErrorState message="Unknown document type." />;
  if (query.isPending) return <LoadingState label="Loading document" />;
  if (query.error) return <ErrorState message={getErrorMessage(query.error)} />;

  const doc = query.data;
  const party = doc.customerId ?? doc.supplierId ?? '—';
  const total = Number(
    doc.total ?? doc.lines?.reduce((acc, line) => acc + Number(line.lineTotal ?? 0), 0) ?? 0,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 bg-white p-8 text-black print:p-0">
      <header className="flex items-start justify-between border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold">ForgeERP</h1>
          <p className="text-sm">{label}</p>
        </div>
        <div className="text-right text-sm">
          <p className="font-semibold">{doc.number}</p>
          <p>{docDate(doc)}</p>
          <p>Status: {doc.status}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="font-semibold uppercase text-gray-500">Party</p>
          <p>{party}</p>
        </div>
        <div>
          <p className="font-semibold uppercase text-gray-500">Reference</p>
          <p>{doc.id}</p>
        </div>
        {doc.reason ? (
          <div className="col-span-2">
            <p className="font-semibold uppercase text-gray-500">Reason</p>
            <p>{doc.reason}</p>
          </div>
        ) : null}
      </section>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-2">Product</th>
            <th className="py-2 text-right">Quantity</th>
            <th className="py-2 text-right">Unit price</th>
            <th className="py-2 text-right">Line total</th>
          </tr>
        </thead>
        <tbody>
          {(doc.lines ?? []).map((line, index) => (
            <tr key={`${line.productId}-${index}`} className="border-b">
              <td className="py-2">{line.productId}</td>
              <td className="py-2 text-right">{line.quantity}</td>
              <td className="py-2 text-right">{line.unitPrice ?? '—'}</td>
              <td className="py-2 text-right">{line.lineTotal ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <footer className="flex justify-end border-t pt-4 text-sm">
        <div className="text-right">
          <p className="font-semibold uppercase text-gray-500">Total</p>
          <p className="text-lg font-bold">{total.toFixed(2)}</p>
        </div>
      </footer>
    </div>
  );
}