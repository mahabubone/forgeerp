import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { UnitsService } from './units.service';
import { CreateConversionDto, CreateUnitDto, UpdateUnitDto } from './dto';

@ApiTags('catalog:units')
@Controller('units')
@UseGuards(AuthGuard)
export class UnitsController {
  constructor(@Inject(UnitsService) private readonly unitsService: UnitsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.unitsService.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  create(@Body() dto: CreateUnitDto, @CurrentUser() user: RequestUser) {
    return this.unitsService.create(requireOrganizationId(user), dto, user);
  }

  @Post('conversions')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  createConversion(@Body() dto: CreateConversionDto, @CurrentUser() user: RequestUser) {
    return this.unitsService.createConversion(requireOrganizationId(user), dto, user);
  }

  @Delete('conversions/:id')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  deleteConversion(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.unitsService.deleteConversion(requireOrganizationId(user), id);
  }

  @Get(':id/conversions')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  conversions(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.unitsService.conversions(requireOrganizationId(user), id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUnitDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.unitsService.update(requireOrganizationId(user), id, dto, user);
  }
}
