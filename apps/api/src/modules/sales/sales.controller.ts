import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { QuotationsService } from './quotations.service';
import { SalesOrdersService } from './sales-orders.service';
import { DeliveriesService } from './deliveries.service';
import {
  CancelSalesOrderDto,
  CreateDeliveryDto,
  CreateQuotationDto,
  CreateSalesOrderDto,
  RejectDto,
} from './dto';

@ApiTags('sales:quotations')
@Controller('quotations')
@UseGuards(AuthGuard)
export class QuotationsController {
  constructor(@Inject(QuotationsService) private readonly service: QuotationsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  create(@Body() dto: CreateQuotationDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Post(':id/submit')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  submit(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.submit(requireOrganizationId(user), id, user);
  }

  @Post(':id/approve')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  approve(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.approve(requireOrganizationId(user), id, user);
  }

  @Post(':id/reject')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  reject(
    @Param('id') id: string,
    @Body() dto: RejectDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.reject(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/convert')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  convert(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.convert(requireOrganizationId(user), id, user);
  }
}

@ApiTags('sales:orders')
@Controller('sales-orders')
@UseGuards(AuthGuard)
export class SalesOrdersController {
  constructor(
    @Inject(SalesOrdersService) private readonly orders: SalesOrdersService,
    @Inject(DeliveriesService) private readonly deliveries: DeliveriesService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(
    @Query('status') status: string | undefined,
    @Query('customerId') customerId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.orders.list(requireOrganizationId(user), { status, customerId }, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  create(@Body() dto: CreateSalesOrderDto, @CurrentUser() user: RequestUser) {
    return this.orders.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id/deliveries')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  deliveriesForOrder(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.deliveries.list(requireOrganizationId(user), { salesOrderId: id });
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.orders.get(requireOrganizationId(user), id);
  }

  @Post(':id/submit')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  submit(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.orders.submit(requireOrganizationId(user), id, user);
  }

  @Post(':id/approve')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  approve(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.orders.approve(requireOrganizationId(user), id, user);
  }

  @Post(':id/reject')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  reject(
    @Param('id') id: string,
    @Body() dto: RejectDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.orders.reject(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/confirm')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  confirm(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.orders.confirm(requireOrganizationId(user), id, user);
  }

  @Post(':id/close')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  close(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.orders.close(requireOrganizationId(user), id, user);
  }

  @Post(':id/cancel')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.approve')
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelSalesOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.orders.cancel(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('sales:deliveries')
@Controller('deliveries')
@UseGuards(AuthGuard)
export class DeliveriesController {
  constructor(@Inject(DeliveriesService) private readonly service: DeliveriesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(
    @Query('status') status: string | undefined,
    @Query('salesOrderId') salesOrderId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { status, salesOrderId }, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.issue')
  create(@Body() dto: CreateDeliveryDto, @CurrentUser() user: RequestUser) {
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
  @RequirePermission('inventory.issue')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.post(requireOrganizationId(user), id, user);
  }
}