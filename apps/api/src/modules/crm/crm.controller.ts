import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { CrmService } from './crm.service';
import { CreateActivityDto, CreateContactDto } from './crm-dto';

@ApiTags('crm')
@Controller()
@UseGuards(AuthGuard)
export class CrmController {
  constructor(@Inject(CrmService) private readonly service: CrmService) {}

  @Get('customer-contacts')
  @UseGuards(PermissionGuard)
  @RequirePermission('crm.view')
  listContacts(
    @Query('customerId') customerId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listContacts(requireOrganizationId(user), customerId);
  }

  @Post('customer-contacts')
  @UseGuards(PermissionGuard)
  @RequirePermission('crm.manage')
  createContact(@Body() dto: CreateContactDto, @CurrentUser() user: RequestUser) {
    return this.service.createContact(requireOrganizationId(user), dto, user);
  }

  @Get('customer-activities')
  @UseGuards(PermissionGuard)
  @RequirePermission('crm.view')
  listActivities(
    @Query('customerId') customerId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.listActivities(requireOrganizationId(user), customerId);
  }

  @Post('customer-activities')
  @UseGuards(PermissionGuard)
  @RequirePermission('crm.manage')
  createActivity(@Body() dto: CreateActivityDto, @CurrentUser() user: RequestUser) {
    return this.service.createActivity(requireOrganizationId(user), dto, user);
  }

  @Get('customers/:id/360')
  @UseGuards(PermissionGuard)
  @RequirePermission('crm.view')
  customer360(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.customer360(requireOrganizationId(user), id);
  }
}