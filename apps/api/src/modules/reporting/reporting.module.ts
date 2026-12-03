import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { ReportScheduleService } from './report-schedule.service';
import { ReportScheduleController } from './report-schedule.controller';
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
  imports: [EmailModule],
  controllers: [
    ReportScheduleController,
    DashboardController,
    ReportExportsController,
    AuditController,
    NotificationsController,
  ],
  providers: [
    ReportScheduleService,
    DashboardService,
    ReportExportService,
    AuditQueryService,
    NotificationsService,
  ],
  exports: [NotificationsService],
})
export class ReportingModule {}
