import { Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { BranchesService } from './branches.service';
import { CreateBranchDto, UpdateBranchDto } from './branch-dto';

@ApiTags('settings:branches')
@Controller('branches')
@UseGuards(AuthGuard)
export class BranchesController {
  constructor(@Inject(BranchesService) private readonly service: BranchesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), user.branchId);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  create(@Body() dto: CreateBranchDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  update(@Param('id') id: string, @Body() dto: UpdateBranchDto, @CurrentUser() user: RequestUser) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }
}