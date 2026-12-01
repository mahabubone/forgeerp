import { Body, Controller, Get, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ExchangeRatesService } from './exchange-rates.service';
import { CreateExchangeRateDto } from './exchange-rate-dto';

@ApiTags('finance:exchange-rates')
@Controller('exchange-rates')
@UseGuards(AuthGuard)
export class ExchangeRatesController {
  constructor(@Inject(ExchangeRatesService) private readonly service: ExchangeRatesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  create(@Body() dto: CreateExchangeRateDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }
}