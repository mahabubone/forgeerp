import { Body, Controller, Get, Inject, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { CashService } from './cash.service';
import { CreateCashBankAccountDto, UpdateCashBankAccountDto } from './cash-dto';

@ApiTags('finance:cash-bank-accounts')
@Controller('cash-bank-accounts')
@UseGuards(AuthGuard)
export class CashController {
  constructor(@Inject(CashService) private readonly service: CashService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  create(@Body() dto: CreateCashBankAccountDto, @CurrentUser() user: RequestUser) {
    return this.service.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(requireOrganizationId(user), id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('finance.manage')
  update(@Param('id') id: string, @Body() dto: UpdateCashBankAccountDto, @CurrentUser() user: RequestUser) {
    return this.service.update(requireOrganizationId(user), id, dto, user);
  }
}