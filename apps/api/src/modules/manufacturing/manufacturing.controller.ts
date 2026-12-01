import { Body, Controller, Get, Inject, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { BomsService } from './boms.service';
import { WorkOrdersService } from './work-orders.service';
import { MaterialIssuesService } from './material-issues.service';
import { ProductionOutputsService } from './production-outputs.service';
import {
  CancelWorkOrderDto,
  ConsumptionDto,
  CreateBomDto,
  CreateMaterialIssueDto,
  CreateOutputDto,
  CreateWorkOrderDto,
  ReleaseWorkOrderDto,
  UpdateBomDto,
} from './dto';

@ApiTags('manufacturing:boms')
@Controller('boms')
@UseGuards(AuthGuard)
export class BomsController {
  constructor(@Inject(BomsService) private readonly service: BomsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  list(
    @Query('productId') productId: string | undefined,
    @Query('status') status: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), { productId, status });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  create(@Body() dto: CreateBomDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateBomDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/activate')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  activate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.activate(requireOrganizationId(user), id, user);
  }

  @Post(':id/deactivate')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  deactivate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.deactivate(requireOrganizationId(user), id, user);
  }
}

@ApiTags('manufacturing:work-orders')
@Controller('work-orders')
@UseGuards(AuthGuard)
export class WorkOrdersController {
  constructor(
    @Inject(WorkOrdersService) private readonly workOrders: WorkOrdersService,
    @Inject(MaterialIssuesService) private readonly materialIssues: MaterialIssuesService,
    @Inject(ProductionOutputsService) private readonly outputs: ProductionOutputsService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  list(
    @Query('status') status: string | undefined,
    @Query('productId') productId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.workOrders.list(requireOrganizationId(user), { status, productId });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  create(@Body() dto: CreateWorkOrderDto, @CurrentUser() user: RequestUser) {
    return this.workOrders.create(requireOrganizationId(user), dto, user);
  }

  @Get('outputs')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  outputsAll(@CurrentUser() user: RequestUser) {
    return this.outputs.list(requireOrganizationId(user));
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.get(requireOrganizationId(user), id);
  }

  @Get(':id/materials')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  materials(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.get(requireOrganizationId(user), id);
  }

  @Get(':id/material-issues')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  issues(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.materialIssues.list(requireOrganizationId(user), id);
  }

  @Post(':id/material-issues')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.execute')
  issueMaterials(
    @Param('id') id: string,
    @Body() dto: CreateMaterialIssueDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.materialIssues.issue(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/consumption')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.execute')
  consumption(
    @Param('id') id: string,
    @Body() dto: ConsumptionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.materialIssues.recordConsumption(requireOrganizationId(user), id, dto, user);
  }

  @Get(':id/outputs')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  outputsList(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.outputs.list(requireOrganizationId(user), id);
  }

  @Post(':id/outputs')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.execute')
  output(
    @Param('id') id: string,
    @Body() dto: CreateOutputDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.outputs.record(requireOrganizationId(user), id, dto, user);
  }

  @Get(':id/cost')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  cost(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.outputs.cost(requireOrganizationId(user), id);
  }

  @Post(':id/release')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  release(
    @Param('id') id: string,
    @Body() dto: ReleaseWorkOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.workOrders.release(requireOrganizationId(user), id, dto, user);
  }

  @Post(':id/start')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.execute')
  start(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.start(requireOrganizationId(user), id, user);
  }

  @Post(':id/hold')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  hold(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.hold(requireOrganizationId(user), id, user);
  }

  @Post(':id/resume')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  resume(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.resume(requireOrganizationId(user), id, user);
  }

  @Post(':id/close')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  close(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.workOrders.close(requireOrganizationId(user), id, user);
  }

  @Post(':id/cancel')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.plan')
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelWorkOrderDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.workOrders.cancel(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('manufacturing:material-issues')
@Controller('material-issues')
@UseGuards(AuthGuard)
export class MaterialIssuesController {
  constructor(
    @Inject(MaterialIssuesService) private readonly service: MaterialIssuesService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  list(@Query('workOrderId') workOrderId: string | undefined, @CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), workOrderId);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('production.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }
}