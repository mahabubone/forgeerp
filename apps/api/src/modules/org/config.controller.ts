import { Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ConfigService } from './config.service';
import { CreatePaymentTermDto, CreateTaxRateDto, UpdateDocumentNumberingDto, UpdatePaymentTermDto, UpdateTaxRateDto } from './config-dto';

@ApiTags('settings:payment-terms')
@Controller('payment-terms')
@UseGuards(AuthGuard)
export class PaymentTermsController {
  constructor(@Inject(ConfigService) private readonly service: ConfigService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listPaymentTerms(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  create(@Body() dto: CreatePaymentTermDto, @CurrentUser() user: RequestUser) {
    return this.service.createPaymentTerm(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  update(@Param('id') id: string, @Body() dto: UpdatePaymentTermDto, @CurrentUser() user: RequestUser) {
    return this.service.updatePaymentTerm(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('settings:tax-rates')
@Controller('tax-rates')
@UseGuards(AuthGuard)
export class TaxRatesController {
  constructor(@Inject(ConfigService) private readonly service: ConfigService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listTaxRates(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  create(@Body() dto: CreateTaxRateDto, @CurrentUser() user: RequestUser) {
    return this.service.createTaxRate(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  update(@Param('id') id: string, @Body() dto: UpdateTaxRateDto, @CurrentUser() user: RequestUser) {
    return this.service.updateTaxRate(requireOrganizationId(user), id, dto, user);
  }
}

@ApiTags('settings:document-numbering')
@Controller('document-numbering')
@UseGuards(AuthGuard)
export class DocumentNumberingController {
  constructor(@Inject(ConfigService) private readonly service: ConfigService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listDocumentNumbering(requireOrganizationId(user));
  }

  @Patch(':documentType')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  update(
    @Param('documentType') documentType: string,
    @Body() dto: UpdateDocumentNumberingDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.updateDocumentNumbering(requireOrganizationId(user), documentType, dto, user);
  }
}