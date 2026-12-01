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
  ],
  exports: [JournalsService],
})
export class FinanceModule {}
