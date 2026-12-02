import { Module } from '@nestjs/common';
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
import { FinanceModule } from './modules/finance/finance.module';
import { ReportingModule } from './modules/reporting/reporting.module';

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
    ConfigModule,
    BranchesModule,
    CrmModule,
    HrmModule,
    AssetsModule,
    ConsolidationModule,
    StatutoryModule,
    HealthModule,
  ],
})
export class AppModule {}
