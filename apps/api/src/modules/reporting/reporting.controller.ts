import { Body, Controller, Get, Inject, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { DashboardService } from './dashboard.service';
import { ReportExportService } from './export.service';
import { AuditQueryService } from './audit-query.service';
import { NotificationsService } from './notifications.service';

@ApiTags('reporting:dashboard')
@Controller('dashboard')
@UseGuards(AuthGuard)
export class DashboardController {
  constructor(@Inject(DashboardService) private readonly service: DashboardService) {}

  @Get('overview')
  overview(
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.overview(requireOrganizationId(user), fromDate, toDate);
  }

  @Get('exceptions')
  exceptions(@CurrentUser() user: RequestUser) {
    return this.service.exceptions(requireOrganizationId(user));
  }
}

@ApiTags('reporting:exports')
@Controller('reports')
@UseGuards(AuthGuard)
export class ReportExportsController {
  constructor(@Inject(ReportExportService) private readonly service: ReportExportService) {}

  @Get('sales')
  sales(@CurrentUser() user: RequestUser) {
    return this.service.salesCsv(requireOrganizationId(user));
  }

  @Get('stock')
  stock(@CurrentUser() user: RequestUser) {
    return this.service.stockCsv(requireOrganizationId(user));
  }
}

@ApiTags('audit')
@Controller('audit')
@UseGuards(AuthGuard)
export class AuditController {
  constructor(@Inject(AuditQueryService) private readonly service: AuditQueryService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('audit.view')
  list(
    @Query('action') action: string | undefined,
    @Query('actorId') actorId: string | undefined,
    @Query('entityType') entityType: string | undefined,
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(requireOrganizationId(user), {
      action,
      actorId,
      entityType,
      fromDate,
      toDate,
    });
  }

  @Get('policy')
  @UseGuards(PermissionGuard)
  @RequirePermission('audit.view')
  policy(@CurrentUser() user: RequestUser) {
    return this.service.policy(requireOrganizationId(user));
  }

  @Post('policy')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  savePolicy(@Body() body: { retentionDays: number }, @CurrentUser() user: RequestUser) {
    return this.service.savePolicy(requireOrganizationId(user), Number(body.retentionDays));
  }

  @Get('export')
  @UseGuards(PermissionGuard)
  @RequirePermission('audit.view')
  export(@CurrentUser() user: RequestUser, @Res() response: import('express').Response) {
    response.setHeader('Content-Type', 'text/csv');
    response.setHeader('Content-Disposition', 'attachment; filename="audit.csv"');
    response.send(this.service.exportCsv(requireOrganizationId(user)));
  }

  @Get('entities/:entityType/:entityId')
  activity(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.entityActivity(requireOrganizationId(user), entityType, entityId);
  }
}

@ApiTags('notifications')
@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(
    @Inject(NotificationsService) private readonly service: NotificationsService,
  ) {}

  @Get()
  list(
    @Query('unreadOnly') unreadOnly: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.list(user.userId, unreadOnly === 'true');
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: RequestUser) {
    return this.service.unreadCount(user.userId);
  }

  @Post(':id/read')
  markRead(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.markRead(user.userId, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: RequestUser) {
    return this.service.markAllRead(user.userId);
  }
}
