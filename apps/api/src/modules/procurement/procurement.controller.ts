import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { RequisitionsService } from './requisitions.service';
import { PurchaseOrdersService } from './purchase-orders.service';
import { GoodsReceiptsService } from './goods-receipts.service';
import { GoodsIssuesService } from './goods-issues.service';
import { SupplierBillsService } from './supplier-bills.service';
import {
  ConvertRequisitionDto,
  CreateGoodsIssueDto,
  CreateGoodsReceiptDto,
  CreatePurchaseOrderDto,
  CreateRequisitionDto,
  CreateSupplierBillDto,
  PostSupplierBillDto,
  RejectDocumentDto,
} from './dto';

@ApiTags('procurement:requisitions')
@Controller('purchase-requisitions')
@UseGuards(AuthGuard)
export class RequisitionsController {
  constructor(@Inject(RequisitionsService) private readonly service: RequisitionsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  create(@Body() dto: CreateRequisitionDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/submit')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  submit(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.submit(requireOrganizationId(user), id, user);
  }

  @Post(':id/approve')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.approve')
  approve(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.approve(requireOrganizationId(user), id, user);
  }

  @Post(':id/reject')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.approve')
  reject(
    @Param('id') id: string,
    @Body() dto: RejectDocumentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.reject(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/convert')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  convert(
    @Param('id') id: string,
    @Body() dto: ConvertRequisitionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.convert(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('procurement:purchase-orders')
@Controller('purchase-orders')
@UseGuards(AuthGuard)
export class PurchaseOrdersController {
  constructor(
    @Inject(PurchaseOrdersService) private readonly service: PurchaseOrdersService,
    @Inject(GoodsReceiptsService) private readonly receiptsService: GoodsReceiptsService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  list(
    @Query('status') status: string | undefined,
    @Query('supplierId') supplierId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { status, supplierId }, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  create(@Body() dto: CreatePurchaseOrderDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Get(':id/receivables')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  receivables(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getReceivables(requireOrganizationId(user), id);
  }

  @Get(':id/receipts')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  receipts(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.receiptsService.list(requireOrganizationId(user), { purchaseOrderId: id });
  }

  @Post(':id/submit')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  submit(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.submit(requireOrganizationId(user), id, user);
  }

  @Post(':id/approve')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.approve')
  approve(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.approve(requireOrganizationId(user), id, user);
  }

  @Post(':id/reject')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.approve')
  reject(
    @Param('id') id: string,
    @Body() dto: RejectDocumentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.reject(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/mark-sent')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  markSent(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.markSent(requireOrganizationId(user), id, user);
  }

  @Post(':id/close')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.manage')
  close(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.close(requireOrganizationId(user), id, user);
  }

  @Post(':id/cancel')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.manage')
  cancel(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.cancel(requireOrganizationId(user), id, user);
  }
}

@ApiTags('procurement:goods-receipts')
@Controller('goods-receipts')
@UseGuards(AuthGuard)
export class GoodsReceiptsController {
  constructor(@Inject(GoodsReceiptsService) private readonly service: GoodsReceiptsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(
    @Query('status') status: string | undefined,
    @Query('purchaseOrderId') purchaseOrderId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { status, purchaseOrderId }, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.receive')
  create(@Body() dto: CreateGoodsReceiptDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.receive')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}

@ApiTags('procurement:goods-issues')
@Controller('goods-issues')
@UseGuards(AuthGuard)
export class GoodsIssuesController {
  constructor(@Inject(GoodsIssuesService) private readonly service: GoodsIssuesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.issue')
  create(@Body() dto: CreateGoodsIssueDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.issue')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}

@ApiTags('procurement:supplier-bills')
@Controller('supplier-bills')
@UseGuards(AuthGuard)
export class SupplierBillsController {
  constructor(@Inject(SupplierBillsService) private readonly service: SupplierBillsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  list(
    @Query('status') status: string | undefined,
    @Query('supplierId') supplierId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { status, supplierId }, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  create(@Body() dto: CreateSupplierBillDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Get(':id/matching')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  matching(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.matching(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  post(
    @Param('id') id: string,
    @Body() dto: PostSupplierBillDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.post(requireOrganizationId(user), id, dto, user);
  }

  @Get('suppliers/:supplierId/payable')
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.view')
  payable(@Param('supplierId') supplierId: string, @CurrentUser() user: RequestUser) {
    return this.service.outstandingPayable(requireOrganizationId(user), supplierId);
  }
}
