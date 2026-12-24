import { Body, Controller, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { PasswordService } from './password.service';
import { AdminResetPasswordDto, ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto } from './password-dto';

@ApiTags('auth:password')
@Controller('auth/password')
export class PasswordController {
  constructor(@Inject(PasswordService) private readonly service: PasswordService) {}

  @Post('change')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  change(@Body() dto: ChangePasswordDto, @CurrentUser() user: RequestUser) {
    return this.service.change(user.userId, dto.currentPassword, dto.newPassword);
  }

  @Post('forgot')
  @HttpCode(202)
  forgot(@Body() dto: ForgotPasswordDto) {
    return this.service.forgot(dto.email);
  }

  @Post('reset')
  @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto) {
    return this.service.reset(dto.token, dto.newPassword);
  }

  @Post('admin-reset/:userId')
  @HttpCode(200)
  @UseGuards(AuthGuard, PermissionGuard)
  @RequirePermission('user.manage')
  adminReset(
    @Body() dto: AdminResetPasswordDto,
    @Param('userId') userId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.adminReset(
      userId,
      dto.newPassword,
      dto.mustChangePassword,
      user.userId,
      requireOrganizationId(user),
    );
  }
}