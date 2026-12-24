import { Module } from '@nestjs/common';
import { DemoController } from './demo.controller';
import { DemoProvisioningService } from './demo.service';
import { MaintenanceService } from './maintenance.service';

@Module({
  controllers: [DemoController],
  providers: [DemoProvisioningService, MaintenanceService],
  exports: [DemoProvisioningService, MaintenanceService],
})
export class DemoModule {}
