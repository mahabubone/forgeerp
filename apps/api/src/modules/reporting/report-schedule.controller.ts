import { Body, Controller, Delete, Get, Inject, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ReportScheduleService } from './report-schedule.service';
import { CreateSubscriptionDto } from './schedule-dto';

@ApiTags('reports:subscriptions')
@Controller('report-subscriptions')
@UseGuards(AuthGuard)
export class ReportScheduleController {
  constructor(@Inject(ReportScheduleService) private readonly service: ReportScheduleService) {}

  @Get()
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user), user.userId);
  }

  @Post()
  create(@Body() dto: CreateSubscriptionDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), user, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.remove(requireOrganizationId(user), id, user.userId);
  }
}