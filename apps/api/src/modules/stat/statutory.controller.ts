import { Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { StatutoryService } from './statutory.service';
import { GenerateFilingDto } from './stat-dto';

@ApiTags('statutory:drafts')
@Controller('statutory-filings')
@UseGuards(AuthGuard)
export class StatutoryController {
  constructor(@Inject(StatutoryService) private readonly service: StatutoryService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('stat.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post('generate')
  @UseGuards(PermissionGuard)
  @RequirePermission('stat.manage')
  generate(@Body() dto: GenerateFilingDto, @CurrentUser() user: RequestUser) {
    return this.service.generateDraft(requireOrganizationId(user), dto, user);
  }
}