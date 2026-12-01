import { Body, Controller, Get, Inject, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { WarehousesService } from './warehouses.service';
import { CreateLocationDto, CreateWarehouseDto, UpdateLocationDto, UpdateWarehouseDto } from './dto';

@ApiTags('inventory:warehouses')
@Controller('warehouses')
@UseGuards(AuthGuard)
export class WarehousesController {
  constructor(
    @Inject(WarehousesService) private readonly warehousesService: WarehousesService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.warehousesService.list(requireOrganizationId(user), status, user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  create(@Body() dto: CreateWarehouseDto, @CurrentUser() user: RequestUser) {
    return this.warehousesService.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id/locations')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  locations(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.warehousesService.listLocations(requireOrganizationId(user), id);
  }

  @Post(':id/locations')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  createLocation(
    @Param('id') id: string,
    @Body() dto: CreateLocationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.warehousesService.createLocation(requireOrganizationId(user), id, dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateWarehouseDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.warehousesService.update(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('inventory:locations')
@Controller('locations')
@UseGuards(AuthGuard)
export class LocationsController {
  constructor(
    @Inject(WarehousesService) private readonly warehousesService: WarehousesService,
  ) {}

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLocationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.warehousesService.updateLocation(requireOrganizationId(user), id, dto, user);
  }
}
