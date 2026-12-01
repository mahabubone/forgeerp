import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { LocationsController, WarehousesController } from './warehouses.controller';
import { WarehousesService } from './warehouses.service';
import {
  StockBalancesController,
  StockController,
  StockMovementsController,
} from './stock.controller';
import { StockService } from './stock.service';
import { TransfersController, AdjustmentsController, StockCountsController } from './gap.controller';
import { InventoryGapService } from './gap.service';
import { ReservationsController } from './reservations.controller';
import { ReservationsService } from './reservations.service';

@Module({
  controllers: [
    WarehousesController,
    LocationsController,
    StockController,
    StockMovementsController,
    StockBalancesController,
    ReservationsController,
    TransfersController,
    AdjustmentsController,
    StockCountsController,
  ],
  providers: [AuditService, WarehousesService, StockService, ReservationsService, InventoryGapService],
  exports: [WarehousesService, StockService, ReservationsService, InventoryGapService],
})
export class InventoryModule {}
