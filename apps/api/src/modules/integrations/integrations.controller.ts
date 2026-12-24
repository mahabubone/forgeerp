import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { IntegrationsService } from './integrations.service';
import { CallbackDto, CreatePaymentRequestDto } from './dto';

@ApiTags('integrations')
@Controller('integrations')
@UseGuards(AuthGuard)
export class IntegrationsController {
  constructor(@Inject(IntegrationsService) private readonly service: IntegrationsService) {}

  @Get('providers')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  providers() {
    return this.service.providers();
  }

  @Get('payment-requests')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  requests(@CurrentUser() user: RequestUser, @Query('status') status?: string) {
    return this.service.listRequests(requireOrganizationId(user), status);
  }

  @Get('events')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  events(@CurrentUser() user: RequestUser) {
    return this.service.listEvents(requireOrganizationId(user));
  }

  @Get('sms')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  sms(@CurrentUser() user: RequestUser) {
    return this.service.listSmsDeliveries(requireOrganizationId(user));
  }

  @Get('invoices')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  invoices(@CurrentUser() user: RequestUser) {
    return this.service.collectibleInvoices(requireOrganizationId(user));
  }

  @Post('payment-requests')
  @HttpCode(201)
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreatePaymentRequestDto,
  ) {
    return this.service.createRequest(requireOrganizationId(user), dto, user);
  }

  @Post('callbacks')
  @HttpCode(200)
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  callback(@CurrentUser() user: RequestUser, @Body() dto: CallbackDto) {
    return this.service.processCallback(requireOrganizationId(user), dto, user);
  }

  @Post('requests/:id/confirm')
  @HttpCode(200)
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  confirm(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.confirmRequest(requireOrganizationId(user), id, user);
  }

  @Post('events/:id/replay')
  @HttpCode(200)
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.post')
  replay(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.replayEvent(requireOrganizationId(user), id, user);
  }
}

/**
 * Public callback endpoint for the external PayStation simulator.
 * No session/CSRF guard: the per-request callback token and provider status
 * verification authenticate and validate the event before settlement.
 */
@ApiTags('integrations:webhooks')
@Controller('integrations/webhooks')
export class IntegrationsWebhookController {
  constructor(@Inject(IntegrationsService) private readonly service: IntegrationsService) {}

  @Post('paystation')
  @HttpCode(200)
  paystation(@Req() request: Request, @Body() body: Record<string, unknown>) {
    const token = typeof request.query?.token === 'string' ? request.query.token : undefined;
    return this.service.handlePaystationWebhook(token, body);
  }
}
