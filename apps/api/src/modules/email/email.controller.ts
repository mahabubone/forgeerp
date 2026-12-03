import { Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { EmailService } from './email.service';
import { SaveEmailSettingsDto, TestEmailDto } from './email-dto';

@ApiTags('platform:email')
@Controller('email')
@UseGuards(AuthGuard)
export class EmailController {
  constructor(@Inject(EmailService) private readonly service: EmailService) {}

  @Get('settings')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  settings(@CurrentUser() user: RequestUser) {
    return this.service.getSettings(requireOrganizationId(user));
  }

  @Post('settings')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  save(@Body() dto: SaveEmailSettingsDto, @CurrentUser() user: RequestUser) {
    return this.service.saveSettings(requireOrganizationId(user), dto);
  }

  @Post('test')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  test(@Body() dto: TestEmailDto, @CurrentUser() user: RequestUser) {
    return this.service.send(requireOrganizationId(user), {
      to: dto.to,
      template: 'notification_digest',
      values: { count: '1' },
    });
  }

  @Get('deliveries')
  @UseGuards(PermissionGuard)
  @RequirePermission('notif.view')
  deliveries(@CurrentUser() user: RequestUser) {
    return this.service.listDeliveries(requireOrganizationId(user));
  }
}