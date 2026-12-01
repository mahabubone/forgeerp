import { Controller, Get, Inject, Param, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { SalesReturnsService } from './sales-returns.service';

@ApiTags('sales:credit-notes')
@Controller('credit-notes')
@UseGuards(AuthGuard)
export class CreditNotesController {
  constructor(@Inject(SalesReturnsService) private readonly service: SalesReturnsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listCreditNotes(requireOrganizationId(user), user.branchId);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.getCreditNote(requireOrganizationId(user), id);
  }
}