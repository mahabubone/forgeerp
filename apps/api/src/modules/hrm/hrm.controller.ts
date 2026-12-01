import { Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { HrmService } from './hrm.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './hrm-dto';

@ApiTags('hrm:employees')
@Controller('employees')
@UseGuards(AuthGuard)
export class HrmController {
  constructor(@Inject(HrmService) private readonly service: HrmService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('hrm.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('hrm.manage')
  create(@Body() dto: CreateEmployeeDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('hrm.manage')
  update(@Param('id') id: string, @Body() dto: UpdateEmployeeDto, @CurrentUser() user: RequestUser) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }
}