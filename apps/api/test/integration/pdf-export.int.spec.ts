import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { customers, salesInvoices, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { PdfService } from '../../src/modules/documents/pdf.service';
import { resetDatabase } from '../helpers';

const service = new PdfService();

async function seed() {
  const [user] = await db.insert(users).values({ email: `pdf-${Math.random().toString(36).slice(2)}@test.local`, passwordHash: await hashPassword('Password!123'), fullName: 'PDF' }).returning();
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({ name: 'PDF Org', businessIdentifier: `PDF-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [customer] = await db.insert(customers).values({ organizationId: organization.id, code: 'CUST', name: 'Customer' }).returning();
  const [invoice] = await db.insert(salesInvoices).values({
    organizationId: organization.id, number: 'INV-2026-000001', customerId: customer.id,
    invoiceDate: new Date('2026-12-01'), total: '150.000000', currency: 'BDT',
  }).returning();
  return { organization, invoice, customer, user };
}

describe('PDF export (integration)', () => {
  beforeEach(resetDatabase);

  it('generates a PDF for an owned invoice', async () => {
    const { organization, invoice } = await seed();
    const pdf = await service.invoice(organization.id, invoice.id);
    expect(pdf.filename).toBe('sales-invoice-INV-2026-000001.pdf');
    expect(pdf.content.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('does not expose another organization’s invoice', async () => {
    const { invoice } = await seed();
    await expect(service.invoice('00000000-0000-4000-8000-000000000000', invoice.id)).rejects.toThrow('Invoice not found');
  });
});