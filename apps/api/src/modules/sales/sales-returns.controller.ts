import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { SalesReturnsService } from './sales-returns.service';
import { CreateCustomerReturnDto } from './returns-dto';

@ApiTags('sales:customer-returns')
@Controller('customer-returns')
@UseGuards(AuthGuard)
export class CustomerReturnsController {
  constructor(@Inject(SalesReturnsService) private readonly service: SalesReturnsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.create')
  create(@Body() dto: CreateCustomerReturnDto, @CurrentUser() user: RequestUser) {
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