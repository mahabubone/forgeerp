import { Alert, Badge, Button, Card, CardContent, Input, Label, Select, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@forgerp/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, getErrorMessage } from '../../api/client';
import type { CustomerReceipt, Delivery, SalesInvoice, SupplierPayment, SupplierBill, Account } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { PERMISSION } from '../../auth/permissions';
import { ErrorState, LoadingState, PageHeader } from '../../components/StateViews';
import { useSalesLookups } from '../sales/lookups';
import { PrintButton } from '../print/PrintButton';

type Tab = 'invoices' | 'receipts' | 'payments';

export function FinanceDocumentsPage() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const lookups = useSalesLookups();
  const canPost = hasPermission(PERMISSION.financePost);
  const [tab, setTab] = useState<Tab>('invoices');
  const [error, setError] = useState<string | null>(null);

  const accounts = useQuery({ queryKey: ['finance', 'accounts'], queryFn: () => api.get<Account[]>('/accounts') });
  const invoices = useQuery({ queryKey: ['finance', 'sales-invoices'], queryFn: () => api.get<SalesInvoice[]>('/sales-invoices') });
  const receipts = useQuery({ queryKey: ['finance', 'receipts'], queryFn: () => api.get<CustomerReceipt[]>('/customer-receipts') });
  const payments = useQuery({ queryKey: ['finance', 'supplier-payments'], queryFn: () => api.get<SupplierPayment[]>('/supplier-payments') });
  const deliveries = useQuery({ queryKey: ['finance', 'deliveries'], queryFn: () => api.get<Delivery[]>('/deliveries?status=POSTED') });
  const bills = useQuery({ queryKey: ['finance', 'bills'], queryFn: () => api.get<SupplierBill[]>('/supplier-bills?status=POSTED') });

  const [invoiceCustomer, setInvoiceCustomer] = useState('');
  const [deliveryId, setDeliveryId] = useState('');
  const [deliveryLineId, setDeliveryLineId] = useState('');
  const [invoiceQty, setInvoiceQty] = useState('');
  const [invoicePrice, setInvoicePrice] = useState('');
  const [invoiceCurrency, setInvoiceCurrency] = useState('');
  const [receiptCustomer, setReceiptCustomer] = useState('');
  const [receiptAmount, setReceiptAmount] = useState('');
  const [receiptCash, setReceiptCash] = useState('');
  const [receiptInvoice, setReceiptInvoice] = useState('');
  const [paymentSupplier, setPaymentSupplier] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentCash, setPaymentCash] = useState('');
  const [paymentBill, setPaymentBill] = useState('');

  const deliveryDetail = useQuery({
    queryKey: ['finance', 'delivery', deliveryId],
    queryFn: () => api.get<Delivery>(`/deliveries/${deliveryId}`),
    enabled: deliveryId !== '',
  });

  const createInvoice = useMutation({
    mutationFn: () => api.post('/sales-invoices', {
      customerId: invoiceCustomer,
      deliveryId,
      invoiceDate: new Date().toISOString().slice(0, 10),
      ...(invoiceCurrency.trim() ? { currency: invoiceCurrency.trim().toUpperCase() } : {}),
      lines: [{ deliveryLineId, quantity: invoiceQty, unitPrice: invoicePrice }],
    }),
    onSuccess: async () => { setError(null); await queryClient.invalidateQueries({ queryKey: ['finance', 'sales-invoices'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const createReceipt = useMutation({
    mutationFn: () => api.post('/customer-receipts', {
      customerId: receiptCustomer,
      receiptDate: new Date().toISOString().slice(0, 10),
      amount: receiptAmount,
      cashAccountId: receiptCash,
      allocations: receiptInvoice ? [{ invoiceId: receiptInvoice, amount: receiptAmount }] : [],
    }),
    onSuccess: async () => { setError(null); await queryClient.invalidateQueries({ queryKey: ['finance', 'receipts'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const createPayment = useMutation({
    mutationFn: () => api.post('/supplier-payments', {
      supplierId: paymentSupplier,
      paymentDate: new Date().toISOString().slice(0, 10),
      amount: paymentAmount,
      cashAccountId: paymentCash,
      allocations: paymentBill ? [{ billId: paymentBill, amount: paymentAmount }] : [],
    }),
    onSuccess: async () => { setError(null); await queryClient.invalidateQueries({ queryKey: ['finance', 'supplier-payments'] }); },
    onError: (err) => setError(getErrorMessage(err)),
  });
  const post = useMutation({
    mutationFn: ({ path, id }: { path: string; id: string }) => api.post(`/${path}/${id}/post`),
    onSuccess: async () => {
      await Promise.all(['finance', 'sales-invoices', 'receipts', 'supplier-payments', 'finance'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ));
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  if (lookups.isLoading || accounts.isPending) return <LoadingState label="Loading finance documents" />;
  if (accounts.error) return <ErrorState message={getErrorMessage(accounts.error)} />;

  const cashAccounts = accounts.data.filter((account) => account.cashBank || account.code === 'CASH');

  return (
    <div className="space-y-4">
      <PageHeader title="Finance Documents" description="Invoices, customer receipts and supplier payments." />
      {error && <Alert variant="error">{error}</Alert>}
      <div className="flex gap-2">
        {(['invoices', 'receipts', 'payments'] as Tab[]).map((item) => (
          <Button key={item} variant={tab === item ? 'default' : 'outline'} onClick={() => setTab(item)}>
            {item.charAt(0).toUpperCase() + item.slice(1)}
          </Button>
        ))}
      </div>

      {tab === 'invoices' && (
        <>
          <Card>
            <CardContent className="grid gap-3 md:grid-cols-5">
              <div>
                <Label htmlFor="fi-customer">Customer</Label>
                <Select id="fi-customer" value={invoiceCustomer} onChange={(e) => setInvoiceCustomer(e.target.value)}>
                  <option value="">Select</option>
                  {lookups.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.code}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="fi-delivery">Delivered</Label>
                <Select id="fi-delivery" value={deliveryId} onChange={(e) => { setDeliveryId(e.target.value); setDeliveryLineId(''); }}>
                  <option value="">Select delivery</option>
                  {(deliveries.data ?? []).map((delivery) => <option key={delivery.id} value={delivery.id}>{delivery.number}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="fi-line">Line</Label>
                <Select id="fi-line" value={deliveryLineId} onChange={(e) => setDeliveryLineId(e.target.value)} disabled={!deliveryDetail.data}>
                  <option value="">Select line</option>
                  {(deliveryDetail.data?.lines ?? []).map((line) => <option key={line.id} value={line.id}>{line.productId}</option>)}
                </Select>
              </div>
              <div><Label htmlFor="fi-qty">Quantity</Label><Input id="fi-qty" value={invoiceQty} onChange={(e) => setInvoiceQty(e.target.value)} /></div>
              <div className="flex items-end"><Button disabled={!invoiceCustomer || !deliveryId || !deliveryLineId || !invoiceQty || !invoicePrice} onClick={() => createInvoice.mutate()}>Create invoice</Button></div>
              <div className="md:col-span-5"><Label htmlFor="fi-price">Unit price</Label><Input id="fi-price" value={invoicePrice} onChange={(e) => setInvoicePrice(e.target.value)} /></div>
              <div className="md:col-span-2"><Label htmlFor="fi-currency">Currency (optional)</Label><Input id="fi-currency" value={invoiceCurrency} onChange={(e) => setInvoiceCurrency(e.target.value)} placeholder="Base currency" /></div>
            </CardContent>
          </Card>
          <Card><CardContent className="p-0">
            <Table><TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>{(invoices.data ?? []).map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="font-medium">{invoice.number}</TableCell>
                  <TableCell>{lookups.customers.find((c) => c.id === invoice.customerId)?.name ?? invoice.customerId}</TableCell>
                  <TableCell>{invoice.total}</TableCell>
                  <TableCell><Badge variant={invoice.status === 'POSTED' ? 'success' : 'outline'}>{invoice.status}</Badge></TableCell>
                  <TableCell className="flex gap-2">
                    {canPost && invoice.status === 'DRAFT' && <Button size="sm" onClick={() => post.mutate({ path: 'sales-invoices', id: invoice.id })}>Post</Button>}
                    <PrintButton docType="sales_invoice" id={invoice.id} />
                  </TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
        </>
      )}

      {tab === 'receipts' && (
        <>
          <Card><CardContent className="grid gap-3 md:grid-cols-5">
            <div>
              <Label htmlFor="fr-customer">Customer</Label>
              <Select id="fr-customer" value={receiptCustomer} onChange={(e) => setReceiptCustomer(e.target.value)}>
                <option value="">Select</option>
                {lookups.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.code}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="fr-amount">Amount</Label><Input id="fr-amount" value={receiptAmount} onChange={(e) => setReceiptAmount(e.target.value)} /></div>
            <div>
              <Label htmlFor="fr-cash">Cash account</Label>
              <Select id="fr-cash" value={receiptCash} onChange={(e) => setReceiptCash(e.target.value)}>
                <option value="">Select</option>
                {cashAccounts.map((account) => <option key={account.id} value={account.id}>{account.code}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="fr-invoice">Allocate to invoice</Label>
              <Select id="fr-invoice" value={receiptInvoice} onChange={(e) => setReceiptInvoice(e.target.value)}>
                <option value="">Unallocated</option>
                {(invoices.data ?? []).filter((invoice) => invoice.status === 'POSTED').map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.number}</option>)}
              </Select>
            </div>
            <div className="flex items-end"><Button disabled={!receiptCustomer || !receiptAmount || !receiptCash} onClick={() => createReceipt.mutate()}>Create receipt</Button></div>
          </CardContent></Card>
          <Card><CardContent className="p-0">
            <Table><TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Amount</TableHead><TableHead>Unallocated</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>{(receipts.data ?? []).map((receipt) => (
                <TableRow key={receipt.id}>
                  <TableCell className="font-medium">{receipt.number}</TableCell>
                  <TableCell>{receipt.amount}</TableCell>
                  <TableCell>{receipt.unallocatedAmount}</TableCell>
                  <TableCell><Badge variant={receipt.status === 'POSTED' ? 'success' : 'outline'}>{receipt.status}</Badge></TableCell>
                  <TableCell>{canPost && receipt.status === 'DRAFT' && <Button size="sm" onClick={() => post.mutate({ path: 'customer-receipts', id: receipt.id })}>Post</Button>}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
        </>
      )}

      {tab === 'payments' && (
        <>
          <Card><CardContent className="grid gap-3 md:grid-cols-5">
            <div>
              <Label htmlFor="fp-supplier">Supplier</Label>
              <Select id="fp-supplier" value={paymentSupplier} onChange={(e) => setPaymentSupplier(e.target.value)}>
                <option value="">Select</option>
                {lookups.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.code}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="fp-amount">Amount</Label><Input id="fp-amount" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} /></div>
            <div>
              <Label htmlFor="fp-cash">Cash account</Label>
              <Select id="fp-cash" value={paymentCash} onChange={(e) => setPaymentCash(e.target.value)}>
                <option value="">Select</option>
                {cashAccounts.map((account) => <option key={account.id} value={account.id}>{account.code}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="fp-bill">Allocate to bill</Label>
              <Select id="fp-bill" value={paymentBill} onChange={(e) => setPaymentBill(e.target.value)}>
                <option value="">Unallocated</option>
                {(bills.data ?? []).map((bill) => <option key={bill.id} value={bill.id}>{bill.number}</option>)}
              </Select>
            </div>
            <div className="flex items-end"><Button disabled={!paymentSupplier || !paymentAmount || !paymentCash} onClick={() => createPayment.mutate()}>Create payment</Button></div>
          </CardContent></Card>
          <Card><CardContent className="p-0">
            <Table><TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Amount</TableHead><TableHead>Unallocated</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>{(payments.data ?? []).map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">{payment.number}</TableCell>
                  <TableCell>{payment.amount}</TableCell>
                  <TableCell>{payment.unallocatedAmount}</TableCell>
                  <TableCell><Badge variant={payment.status === 'POSTED' ? 'success' : 'outline'}>{payment.status}</Badge></TableCell>
                  <TableCell>{canPost && payment.status === 'DRAFT' && <Button size="sm" onClick={() => post.mutate({ path: 'supplier-payments', id: payment.id })}>Post</Button>}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
