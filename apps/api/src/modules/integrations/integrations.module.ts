import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { IntegrationsController, IntegrationsWebhookController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';

@Module({
  imports: [FinanceModule],
  controllers: [IntegrationsController, IntegrationsWebhookController],
  providers: [IntegrationsService],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
