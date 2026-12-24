import { BadRequestException, Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { PrivacyService } from './privacy.service';

@ApiTags('privacy')
@Controller('users')
@UseGuards(AuthGuard)
export class PrivacyController {
  constructor(@Inject(PrivacyService) private readonly service: PrivacyService) {}

  @Get(':id/export')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  export(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.export(requireOrganizationId(user), id);
  }

  @Post(':id/delete')
  @UseGuards(PermissionGuard)
  @RequirePermission('user.manage')
  delete(@Param('id') id: string, @Body() body: { confirm: boolean }, @CurrentUser() user: RequestUser) {
    if (body.confirm !== true) throw new BadRequestException('Confirmation required');
    return this.service.anonymize(requireOrganizationId(user), id, user.userId);
  }
}
