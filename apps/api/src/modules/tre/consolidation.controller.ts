import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ConsolidationService } from './consolidation.service';
import { AddGroupMemberDto, CreateGroupDto } from './tre-dto';

@ApiTags('treasury:consolidation')
@Controller('consolidation-groups')
@UseGuards(AuthGuard)
export class ConsolidationController {
  constructor(@Inject(ConsolidationService) private readonly service: ConsolidationService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('consol.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listGroups(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('consol.manage')
  create(@Body() dto: CreateGroupDto, @CurrentUser() user: RequestUser) {
    return this.service.createGroup(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('consol.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getGroup(requireOrganizationId(user), id);
  }

  @Post(':id/members')
  @UseGuards(PermissionGuard)
  @RequirePermission('consol.manage')
  addMember(
    @Param('id') id: string,
    @Body() dto: AddGroupMemberDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.addMember(requireOrganizationId(user), id, dto, user);
  }

  @Get(':id/consolidate')
  @UseGuards(PermissionGuard)
  @RequirePermission('consol.view')
  consolidate(
    @Param('id') id: string,
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    const to = toDate ?? new Date().toISOString().slice(0, 10);
    const from = fromDate ?? `${to.slice(0, 7)}-01`;
    return this.service.consolidate(requireOrganizationId(user), id, from, to);
  }
}