import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { FinanceModule } from '../finance/finance.module';
import { SalesModule } from '../sales/sales.module';
import { CrmController } from './crm.controller';
import { CrmService } from './crm.service';

@Module({
  imports: [FinanceModule, SalesModule],
  controllers: [CrmController],
  providers: [AuditService, CrmService],
  exports: [CrmService],
})
export class CrmModule {}