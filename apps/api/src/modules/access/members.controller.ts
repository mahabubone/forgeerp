import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Patch, Post, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { MembersService } from './members.service';
import { InviteMemberDto, UpdateMemberDto } from './dto';
import { InviteNewMemberDto, UpdateProfileDto, UpdateUserStatusDto } from './user-dto';

@ApiTags('members')
@Controller('organizations/me/members')
@UseGuards(AuthGuard)
export class MembersController {
  constructor(@Inject(MembersService) private readonly membersService: MembersService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('user.view')
  list(@CurrentUser() user: RequestUser) {
    return this.membersService.list(activeOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  invite(@Body() dto: InviteMemberDto, @CurrentUser() user: RequestUser) {
    return this.membersService.invite(activeOrganizationId(user), dto, user);
  }

  @Post('invite-new')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  inviteNew(@Body() dto: InviteNewMemberDto, @CurrentUser() user: RequestUser) {
    return this.membersService.inviteNew(activeOrganizationId(user), dto, user);
  }

  @Patch('profile/me')
  @UseGuards(AuthGuard)
  updateProfile(@Body() dto: UpdateProfileDto, @CurrentUser() user: RequestUser) {
    return this.membersService.updateProfile(user.userId, dto);
  }

  @Patch(':userId/status')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  deactivate(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: RequestUser,
  ) {
    if (dto.status !== 'inactive') throw new BadRequestException('Only inactive is supported here');
    return this.membersService.deactivateUser(activeOrganizationId(user), userId, user);
  }

  @Patch(':userId/roles')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  assignRoles(
    @Param('userId') userId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentUser() user: RequestUser,
  ) {
    if (!dto.roleIds) throw new BadRequestException('roleIds is required');
    return this.membersService.update(activeOrganizationId(user), userId, { roleIds: dto.roleIds }, user);
  }

  @Patch(':userId')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  update(
    @Param('userId') userId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.membersService.update(activeOrganizationId(user), userId, dto, user);
  }
}

function activeOrganizationId(user: RequestUser): string {
  if (!user.activeOrganizationId) throw new ForbiddenException('No active organization');
  return user.activeOrganizationId;
}
