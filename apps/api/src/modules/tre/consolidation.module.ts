import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { FinanceModule } from '../finance/finance.module';
import { ConsolidationController } from './consolidation.controller';
import { ConsolidationService } from './consolidation.service';

@Module({
  imports: [FinanceModule],
  controllers: [ConsolidationController],
  providers: [AuditService, ConsolidationService],
  exports: [ConsolidationService],
})
export class ConsolidationModule {}