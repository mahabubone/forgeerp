import { Body, Controller, Get, Inject, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { AccountsService } from './accounts.service';
import { JournalsService } from './journals.service';
import { InvoicesService } from './invoices.service';
import { ReceiptsService } from './receipts.service';
import { ReceivablesService } from './receivables.service';
import { SupplierPaymentsService } from './supplier-payments.service';
import { FinanceReportsService } from './reports.service';
import {
  CreateAccountDto,
  CreateInvoiceDto,
  CreateJournalDto,
  CreatePeriodDto,
  CreateReceiptDto,
  CreateSupplierPaymentDto,
  ReverseDto,
} from './dto';

@ApiTags('finance:accounts')
@Controller('accounts')
@UseGuards(AuthGuard)
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly service: AccountsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(
    @Query('accountType') accountType: string | undefined,
    @Query('status') status: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { accountType, status });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  create(@Body() dto: CreateAccountDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateAccountDto> & { status?: string },
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('finance:periods')
@Controller('accounting-periods')
@UseGuards(AuthGuard)
export class AccountingPeriodsController {
  constructor(@Inject(AccountsService) private readonly service: AccountsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.listPeriods(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  create(@Body() dto: CreatePeriodDto, @CurrentUser() user: RequestUser) {
    return this.service.createPeriod(requireOrganizationId(user), dto, user);
  }

  @Post(':id/close')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  close(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.setPeriodStatus(requireOrganizationId(user), id, 'CLOSED', user);
  }

  @Post(':id/reopen')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  reopen(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.setPeriodStatus(requireOrganizationId(user), id, 'OPEN', user);
  }
}

@ApiTags('finance:journals')
@Controller('journals')
@UseGuards(AuthGuard)
export class JournalsController {
  constructor(@Inject(JournalsService) private readonly service: JournalsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(
    @Query('status') status: string | undefined,
    @Query('sourceType') sourceType: string | undefined,
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { status, sourceType, fromDate, toDate });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  create(@Body() dto: CreateJournalDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateJournalDto>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }

  @Post(':id/reverse')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.reverse')
  reverse(
    @Param('id') id: string,
    @Body() dto: ReverseDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.reverse(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('finance:sales-invoices')
@Controller('sales-invoices')
@UseGuards(AuthGuard)
export class InvoicesController {
  constructor(@Inject(InvoicesService) private readonly service: InvoicesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  create(@Body() dto: CreateInvoiceDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}

@ApiTags('finance:customer-receipts')
@Controller('customer-receipts')
@UseGuards(AuthGuard)
export class ReceiptsController {
  constructor(@Inject(ReceiptsService) private readonly service: ReceiptsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  create(@Body() dto: CreateReceiptDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}

@ApiTags('finance:receivables')
@Controller('receivables')
@UseGuards(AuthGuard)
export class ReceivablesController {
  constructor(@Inject(ReceivablesService) private readonly service: ReceivablesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  balances(@Query('asOf') asOf: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.balances(requireOrganizationId(user), asOf);
  }

  @Get('aging')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  aging(@Query('asOf') asOf: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.aging(requireOrganizationId(user), asOf);
  }

  @Get('customers/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  customer(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.customerDetail(requireOrganizationId(user), id);
  }
}

@ApiTags('finance:supplier-payments')
@Controller('supplier-payments')
@UseGuards(AuthGuard)
export class SupplierPaymentsController {
  constructor(
    @Inject(SupplierPaymentsService) private readonly service: SupplierPaymentsService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  create(@Body() dto: CreateSupplierPaymentDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}

@ApiTags('finance:payables')
@Controller('payables')
@UseGuards(AuthGuard)
export class PayablesController {
  constructor(
    @Inject(SupplierPaymentsService) private readonly service: SupplierPaymentsService,
  ) {}

  @Get('suppliers/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  supplier(
    @Param('id') id: string,
    @Query('asOf') asOf: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.payable(requireOrganizationId(user), id, asOf);
  }
}

@ApiTags('finance:reports')
@Controller('reports')
@UseGuards(AuthGuard)
export class ReportsController {
  constructor(@Inject(FinanceReportsService) private readonly service: FinanceReportsService) {}

  @Get('general-ledger')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  ledger(
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @Query('accountId') accountId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.ledger(requireOrganizationId(user), { fromDate, toDate, accountId });
  }

  @Get('trial-balance')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  trialBalance(
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.trialBalance(requireOrganizationId(user), { fromDate, toDate });
  }

  @Get('profit-and-loss')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  pnl(
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.profitAndLoss(requireOrganizationId(user), { fromDate, toDate });
  }

  @Get('balance-sheet')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  balanceSheet(@Query('asOf') asOf: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.balanceSheet(requireOrganizationId(user), asOf);
  }

  @Get('inventory-valuation')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  valuation(@Query('asOf') asOf: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.inventoryValuation(requireOrganizationId(user), asOf);
  }
}
