import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { FinanceModule } from '../finance/finance.module';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';

@Module({
  imports: [FinanceModule],
  controllers: [AssetsController],
  providers: [AuditService, AssetsService],
  exports: [AssetsService],
})
export class AssetsModule {}