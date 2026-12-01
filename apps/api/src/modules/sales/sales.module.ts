import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { InventoryModule } from '../inventory/inventory.module';
import { QuotationsController, SalesOrdersController, DeliveriesController } from './sales.controller';
import { QuotationsService } from './quotations.service';
import { SalesOrdersService } from './sales-orders.service';
import { DeliveriesService } from './deliveries.service';

@Module({
  imports: [InventoryModule],
  controllers: [QuotationsController, SalesOrdersController, DeliveriesController],
  providers: [AuditService, QuotationsService, SalesOrdersService, DeliveriesService],
  exports: [SalesOrdersService, DeliveriesService],
})
export class SalesModule {}