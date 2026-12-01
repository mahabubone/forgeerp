import { Module } from '@nestjs/common';
import {
  AuditController,
  DashboardController,
  NotificationsController,
  ReportExportsController,
} from './reporting.controller';
import { DashboardService } from './dashboard.service';
import { ReportExportService } from './export.service';
import { AuditQueryService } from './audit-query.service';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [
    DashboardController,
    ReportExportsController,
    AuditController,
    NotificationsController,
  ],
  providers: [
    DashboardService,
    ReportExportService,
    AuditQueryService,
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class ReportingModule {}
