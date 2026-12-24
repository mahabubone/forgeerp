import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { CsrfMiddleware } from './common/csrf.middleware';
import { SecurityHeadersMiddleware } from './common/security-headers.middleware';
import { RateLimitMiddleware } from './common/rate-limit.middleware';
import { DatabaseModule } from './db/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { AccessModule } from './modules/access/access.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { PartnersModule } from './modules/partners/partners.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { ManufacturingModule } from './modules/manufacturing/manufacturing.module';
import { SalesModule } from './modules/sales/sales.module';
import { ConfigModule } from './modules/org/config.module';
import { BranchesModule } from './modules/org/branches.module';
import { CrmModule } from './modules/crm/crm.module';
import { HrmModule } from './modules/hrm/hrm.module';
import { AssetsModule } from './modules/assets/assets.module';
import { ConsolidationModule } from './modules/tre/consolidation.module';
import { StatutoryModule } from './modules/stat/statutory.module';
import { HealthModule } from './modules/health/health.module';
import { EmailModule } from './modules/email/email.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { FilesModule } from './modules/files/files.module';
import { PrivacyModule } from './modules/privacy/privacy.module';
import { FinanceModule } from './modules/finance/finance.module';
import { ReportingModule } from './modules/reporting/reporting.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { DemoModule } from './modules/demo/demo.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    AccessModule,
    OrganizationsModule,
    CatalogModule,
    PartnersModule,
    InventoryModule,
    ProcurementModule,
    ManufacturingModule,
    SalesModule,
    FinanceModule,
    ReportingModule,
    IntegrationsModule,
    DemoModule,
    ConfigModule,
    BranchesModule,
    CrmModule,
    HrmModule,
    AssetsModule,
    ConsolidationModule,
    StatutoryModule,
    HealthModule,
    EmailModule,
    DocumentsModule,
    FilesModule,
    PrivacyModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware, SecurityHeadersMiddleware, RateLimitMiddleware, CsrfMiddleware)
      .forRoutes('*');
  }
}
