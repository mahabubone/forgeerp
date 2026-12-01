import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { PartnersService } from './partners.service';
import { CreateCustomerDto, UpdateCustomerDto } from './dto';

@ApiTags('partners:customers')
@Controller('customers')
@UseGuards(AuthGuard)
export class CustomersController {
  constructor(@Inject(PartnersService) private readonly partnersService: PartnersService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('partner.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.partnersService.listCustomers(requireOrganizationId(user), status, user);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('partner.manage')
  create(@Body() dto: CreateCustomerDto, @CurrentUser() user: RequestUser) {
    return this.partnersService.createCustomer(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('partner.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.partnersService.getCustomer(requireOrganizationId(user), id, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('partner.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.partnersService.updateCustomer(requireOrganizationId(user), id, dto, user);
  }
}
