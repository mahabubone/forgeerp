import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { products, salesInvoices, stockBalances, warehouses } from '../../db/schema';
import { availableQuantity } from '../inventory/inventory-math';
import { csvRow } from './reporting-math';

@Injectable()
export class ReportExportService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async stockCsv(organizationId: string): Promise<string> {
    const rows = await this.db
      .select({
        sku: products.sku,
        name: products.name,
        warehouse: warehouses.name,
        onHand: stockBalances.onHand,
        reserved: stockBalances.reserved,
      })
      .from(stockBalances)
      .innerJoin(products, eq(stockBalances.productId, products.id))
      .innerJoin(warehouses, eq(stockBalances.warehouseId, warehouses.id))
      .where(eq(stockBalances.organizationId, organizationId));

    const lines = [csvRow(['SKU', 'Product', 'Warehouse', 'On Hand', 'Reserved', 'Available'])];
    for (const row of rows) {
      lines.push(
        csvRow([
          row.sku,
          row.name,
          row.warehouse,
          row.onHand,
          row.reserved,
          availableQuantity(row.onHand, row.reserved),
        ]),
      );
    }
    return lines.join('\n');
  }

  async salesCsv(organizationId: string): Promise<string> {
    const rows = await this.db
      .select({
        number: salesInvoices.number,
        date: salesInvoices.invoiceDate,
        total: salesInvoices.total,
        status: salesInvoices.status,
      })
      .from(salesInvoices)
      .where(eq(salesInvoices.organizationId, organizationId));
    const lines = [csvRow(['Invoice', 'Date', 'Total', 'Status'])];
    for (const row of rows) {
      lines.push(
        csvRow([
          row.number,
          new Date(row.date).toISOString().slice(0, 10),
          row.total,
          row.status,
        ]),
      );
    }
    return lines.join('\n');
  }
}
