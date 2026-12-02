import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { StatutoryController } from './statutory.controller';
import { StatutoryService } from './statutory.service';

@Module({
  controllers: [StatutoryController],
  providers: [AuditService, StatutoryService],
  exports: [StatutoryService],
})
export class StatutoryModule {}