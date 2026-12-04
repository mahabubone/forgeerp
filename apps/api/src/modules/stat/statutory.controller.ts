import { Body, Controller, Get, Header, HttpCode, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { StatutoryService } from './statutory.service';
import { GenerateFilingDto, ReviewFilingDto } from './stat-dto';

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

  @Post(':id/review')
  @HttpCode(200)
  @UseGuards(PermissionGuard)
  @RequirePermission('stat.review')
  review(
    @Param('id') id: string,
    @Body() dto: ReviewFilingDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.review(requireOrganizationId(user), id, dto, user);
  }

  @Get(':id/evidence')
  @UseGuards(PermissionGuard)
  @RequirePermission('stat.view')
  evidence(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.evidence(requireOrganizationId(user), id);
  }

  @Get(':id/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @UseGuards(PermissionGuard)
  @RequirePermission('stat.view')
  export(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.exportCsv(requireOrganizationId(user), id);
  }
}