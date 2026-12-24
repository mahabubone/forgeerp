import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import PDFDocument from 'pdfkit';
import { db } from '../../db/client';
import { customers, organizations, products, salesInvoiceLines, salesInvoices } from '../../db/schema';
import { pdfFilename } from './pdf-math';

@Injectable()
export class PdfService {
  async invoice(organizationId: string, id: string): Promise<{ filename: string; content: Buffer }> {
    const [invoice] = await db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.id, id), eq(salesInvoices.organizationId, organizationId)))
      .limit(1);
    if (!invoice) throw new NotFoundException('Invoice not found');

    const [organization] = await db
      .select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const [customer] = await db
      .select({ name: customers.name })
      .from(customers)
      .where(and(eq(customers.id, invoice.customerId), eq(customers.organizationId, organizationId)))
      .limit(1);
    const lines = await db
      .select({
        productName: products.name,
        sku: products.sku,
        quantity: salesInvoiceLines.quantity,
        unitPrice: salesInvoiceLines.unitPrice,
        lineTotal: salesInvoiceLines.lineTotal,
      })
      .from(salesInvoiceLines)
      .innerJoin(products, eq(salesInvoiceLines.productId, products.id))
      .where(eq(salesInvoiceLines.invoiceId, invoice.id));

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () =>
        resolve({ filename: pdfFilename('sales_invoice', invoice.number), content: Buffer.concat(chunks) }),
      );
      doc.on('error', reject);

      doc.fontSize(18).text(organization?.name ?? 'ForgeERP');
      doc.fontSize(12).text('Sales Invoice');
      doc.moveDown().fontSize(10);
      doc.text(`Invoice number: ${invoice.number}`);
      doc.text(`Customer: ${customer?.name ?? invoice.customerId}`);
      doc.text(`Invoice date: ${new Date(invoice.invoiceDate).toLocaleDateString()}`);
      if (invoice.dueDate) doc.text(`Due date: ${new Date(invoice.dueDate).toLocaleDateString()}`);
      doc.text(`Status: ${invoice.status}`);
      doc.moveDown(1.5);

      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Product', { continued: true, width: 280 });
      doc.text('Qty', { continued: true, width: 60, align: 'right' });
      doc.text('Unit price', { continued: true, width: 80, align: 'right' });
      doc.text('Line total', { width: 80, align: 'right' });
      doc.font('Helvetica');

      let y = doc.y + 4;
      doc.moveTo(48, y).lineTo(547, y).stroke();
      for (const line of lines) {
        y += 16;
        doc.fontSize(9);
        doc.text(`${line.productName} (${line.sku})`, 48, y, { width: 280, lineBreak: false });
        doc.text(line.quantity, 328, y, { width: 60, align: 'right', lineBreak: false });
        doc.text(line.unitPrice, 388, y, { width: 80, align: 'right', lineBreak: false });
        doc.text(line.lineTotal, 468, y, { width: 80, align: 'right', lineBreak: false });
      }
      y += 20;
      doc.moveTo(48, y).lineTo(547, y).stroke();
      doc.font('Helvetica-Bold').fontSize(11);
      doc.text(`Total: ${invoice.total} ${invoice.currency ?? ''}`, 48, y + 10, {
        width: 499,
        align: 'right',
      });
      doc.font('Helvetica').fontSize(9).text(
        'Portfolio demonstration document — fictional data. Not a statutory or commercial invoice.',
        48,
        y + 32,
        { width: 499 },
      );
      doc.end();
    });
  }
}
