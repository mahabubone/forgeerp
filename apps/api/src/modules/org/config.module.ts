import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { DocumentNumberingController, PaymentTermsController, TaxRatesController } from './config.controller';
import { ConfigService } from './config.service';

@Module({
  controllers: [PaymentTermsController, TaxRatesController, DocumentNumberingController],
  providers: [AuditService, ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}