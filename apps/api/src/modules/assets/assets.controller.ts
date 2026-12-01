import { Body, Controller, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { AssetsService } from './assets.service';
import { CreateAssetDto } from './assets-dto';

@ApiTags('assets')
@Controller('fixed-assets')
@UseGuards(AuthGuard)
export class AssetsController {
  constructor(@Inject(AssetsService) private readonly service: AssetsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('assets.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('assets.manage')
  create(@Body() dto: CreateAssetDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Post(':id/depreciate')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  depreciate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.postDepreciation(requireOrganizationId(user), id, user);
  }
}