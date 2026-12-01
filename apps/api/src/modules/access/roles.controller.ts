import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { RolesService } from './roles.service';
import { CreateRoleDto, UpdateRoleDto } from './dto';

@ApiTags('roles')
@Controller('roles')
@UseGuards(AuthGuard)
export class RolesController {
  constructor(@Inject(RolesService) private readonly rolesService: RolesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('role.view')
  list(@CurrentUser() user: RequestUser) {
    return this.rolesService.list(activeOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('role.manage')
  create(@Body() dto: CreateRoleDto, @CurrentUser() user: RequestUser) {
    return this.rolesService.create(activeOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('role.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.rolesService.update(activeOrganizationId(user), id, dto, user);
  }
}

function activeOrganizationId(user: RequestUser): string {
  if (!user.activeOrganizationId) throw new ForbiddenException('No active organization');
  return user.activeOrganizationId;
}
