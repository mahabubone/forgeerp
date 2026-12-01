import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import {
  AccountsController,
  AccountingPeriodsController,
  InvoicesController,
  JournalsController,
  PayablesController,
  ReceiptsController,
  ReceivablesController,
  ReconciliationController,
  ReportsController,
  SupplierPaymentsController,
} from './finance.controller';
import { AccountsService } from './accounts.service';
import { JournalsService } from './journals.service';
import { InvoicesService } from './invoices.service';
import { ReceiptsService } from './receipts.service';
import { ReceivablesService } from './receivables.service';
import { SupplierPaymentsService } from './supplier-payments.service';
import { FinanceReportsService } from './reports.service';
import { CashController } from './cash.controller';
import { CashService } from './cash.service';
import { CashFlowService } from './cash-flow.service';
import { ReconciliationService } from './reconciliation.service';
import { ExchangeRatesController } from './exchange-rates.controller';
import { ExchangeRatesService } from './exchange-rates.service';

@Module({
  controllers: [
    AccountsController,
    AccountingPeriodsController,
    JournalsController,
    InvoicesController,
    ReceiptsController,
    ReceivablesController,
    SupplierPaymentsController,
    PayablesController,
    ReportsController,
    CashController,
    ReconciliationController,
    ExchangeRatesController,
  ],
  providers: [
    AuditService,
    AccountsService,
    JournalsService,
    InvoicesService,
    ReceiptsService,
    ReceivablesService,
    SupplierPaymentsService,
    FinanceReportsService,
    CashService,
    CashFlowService,
    ReconciliationService,
    ExchangeRatesService,
  ],
  exports: [
    JournalsService,
    CashFlowService,
    ReconciliationService,
    ExchangeRatesService,
    ReceivablesService,
    FinanceReportsService,
  ],
})
export class FinanceModule {}