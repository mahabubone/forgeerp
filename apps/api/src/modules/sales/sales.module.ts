import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { InventoryModule } from '../inventory/inventory.module';
import { FinanceModule } from '../finance/finance.module';
import { QuotationsController, SalesOrdersController, DeliveriesController } from './sales.controller';
import { CustomerReturnsController } from './sales-returns.controller';
import { CreditNotesController } from './credit-notes.controller';
import { QuotationsService } from './quotations.service';
import { SalesOrdersService } from './sales-orders.service';
import { DeliveriesService } from './deliveries.service';
import { SalesReturnsService } from './sales-returns.service';

@Module({
  imports: [InventoryModule, FinanceModule],
  controllers: [QuotationsController, SalesOrdersController, DeliveriesController, CustomerReturnsController, CreditNotesController],
  providers: [AuditService, QuotationsService, SalesOrdersService, DeliveriesService, SalesReturnsService],
  exports: [SalesOrdersService, DeliveriesService, SalesReturnsService],
})
export class SalesModule {}