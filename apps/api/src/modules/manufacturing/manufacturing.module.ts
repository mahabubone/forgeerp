import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { InventoryModule } from '../inventory/inventory.module';
import { BomsController, MaterialIssuesController, WorkOrdersController } from './manufacturing.controller';
import { BomsService } from './boms.service';
import { WorkOrdersService } from './work-orders.service';
import { MaterialIssuesService } from './material-issues.service';
import { ProductionOutputsService } from './production-outputs.service';

@Module({
  imports: [InventoryModule],
  controllers: [BomsController, WorkOrdersController, MaterialIssuesController],
  providers: [AuditService, BomsService, WorkOrdersService, MaterialIssuesService, ProductionOutputsService],
  exports: [BomsService, WorkOrdersService],
})
export class ManufacturingModule {}