import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { InventoryModule } from '../inventory/inventory.module';
import {
  GoodsIssuesController,
  GoodsReceiptsController,
  PurchaseOrdersController,
  RequisitionsController,
  SupplierBillsController,
} from './procurement.controller';
import { RequisitionsService } from './requisitions.service';
import { PurchaseOrdersService } from './purchase-orders.service';
import { GoodsReceiptsService } from './goods-receipts.service';
import { GoodsIssuesService } from './goods-issues.service';
import { SupplierBillsService } from './supplier-bills.service';

@Module({
  imports: [InventoryModule],
  controllers: [
    RequisitionsController,
    PurchaseOrdersController,
    GoodsReceiptsController,
    GoodsIssuesController,
    SupplierBillsController,
  ],
  providers: [
    AuditService,
    RequisitionsService,
    PurchaseOrdersService,
    GoodsReceiptsService,
    GoodsIssuesService,
    SupplierBillsService,
  ],
  exports: [PurchaseOrdersService, GoodsReceiptsService, SupplierBillsService],
})
export class ProcurementModule {}
