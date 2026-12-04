import { Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import PDFDocument from 'pdfkit';
import { db } from '../../db/client';
import { salesInvoices } from '../../db/schema';
import { pdfFilename } from './pdf-math';

@Injectable()
export class PdfService {
  async invoice(organizationId: string, id: string): Promise<{ filename: string; content: Buffer }> {
    const [invoice] = await db
      .select()
      .from(salesInvoices)
      .where(eq(salesInvoices.id, id))
      .limit(1);
    if (!invoice || invoice.organizationId !== organizationId) throw new NotFoundException('Invoice not found');

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () =>
        resolve({ filename: pdfFilename('sales_invoice', invoice.number), content: Buffer.concat(chunks) }),
      );
      doc.on('error', reject);
      doc.fontSize(18).text('ForgeERP Sales Invoice');
      doc.moveDown().fontSize(11);
      doc.text(`Number: ${invoice.number}`);
      doc.text(`Customer: ${invoice.customerId}`);
      doc.text(`Date: ${new Date(invoice.invoiceDate).toLocaleDateString()}`);
      doc.text(`Total: ${invoice.total} ${invoice.currency ?? ''}`);
      doc.text(`Status: ${invoice.status}`);
      doc.end();
    });
  }
}