import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { HrmController } from './hrm.controller';
import { HrmService } from './hrm.service';

@Module({
  controllers: [HrmController],
  providers: [AuditService, HrmService],
  exports: [HrmService],
})
export class HrmModule {}