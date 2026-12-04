import { Controller, Get, Inject, Param, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { PdfService } from './pdf.service';

@ApiTags('documents:pdf')
@Controller('documents')
@UseGuards(AuthGuard)
export class PdfController {
  constructor(@Inject(PdfService) private readonly service: PdfService) {}

  @Get('sales_invoice/:id/pdf')
  @UseGuards(PermissionGuard)
  @RequirePermission('sales.view')
  async invoice(@Param('id') id: string, @CurrentUser() user: RequestUser, @Res() response: Response) {
    const pdf = await this.service.invoice(requireOrganizationId(user), id);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', `attachment; filename="${pdf.filename}"`);
    response.send(pdf.content);
  }
}