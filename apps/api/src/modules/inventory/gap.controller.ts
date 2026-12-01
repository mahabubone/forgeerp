import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { InventoryGapService } from './gap.service';
import { CreateAdjustmentDto, CreateStockCountDto, CreateTransferDto } from './gap-dto';

@ApiTags('inventory:transfers')
@Controller('transfers')
@UseGuards(AuthGuard)
export class TransfersController {
  constructor(@Inject(InventoryGapService) private readonly service: InventoryGapService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listTransfers(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.transfer')
  create(@Body() dto: CreateTransferDto, @CurrentUser() user: RequestUser) {
    return this.service.createTransfer(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getTransfer(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.transfer')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.postTransfer(requireOrganizationId(user), id, user);
  }
}

@ApiTags('inventory:adjustments')
@Controller('stock-adjustments')
@UseGuards(AuthGuard)
export class AdjustmentsController {
  constructor(@Inject(InventoryGapService) private readonly service: InventoryGapService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listAdjustments(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  create(@Body() dto: CreateAdjustmentDto, @CurrentUser() user: RequestUser) {
    return this.service.createAdjustment(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getAdjustment(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.postAdjustment(requireOrganizationId(user), id, user);
  }
}

@ApiTags('inventory:stock-counts')
@Controller('stock-counts')
@UseGuards(AuthGuard)
export class StockCountsController {
  constructor(@Inject(InventoryGapService) private readonly service: InventoryGapService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listCounts(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  create(@Body() dto: CreateStockCountDto, @CurrentUser() user: RequestUser) {
    return this.service.createCount(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getCount(requireOrganizationId(user), id);
  }

  @Post(':id/post')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  post(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.postCount(requireOrganizationId(user), id, user);
  }
}