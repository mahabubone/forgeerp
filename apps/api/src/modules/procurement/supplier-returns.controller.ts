import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { SupplierReturnsService } from './supplier-returns.service';
import { CreateSupplierReturnDto } from '../sales/returns-dto';

@ApiTags('procurement:supplier-returns')
@Controller('supplier-returns')
@UseGuards(AuthGuard)
export class SupplierReturnsController {
  constructor(@Inject(SupplierReturnsService) private readonly service: SupplierReturnsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('procurement.create')
  create(@Body() dto: CreateSupplierReturnDto, @CurrentUser() user: RequestUser) {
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