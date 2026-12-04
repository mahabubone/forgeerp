import { Controller, Get, Inject, Param, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { FilesService } from './files.service';

@ApiTags('platform:attachments')
@Controller('attachments')
@UseGuards(AuthGuard)
export class FilesController {
  constructor(@Inject(FilesService) private readonly service: FilesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(requireOrganizationId(user));
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('entityType') entityType: string | undefined,
    @Query('entityId') entityId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.upload(requireOrganizationId(user), user, file, entityType, entityId);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.view')
  download(@Param('id') id: string, @CurrentUser() user: RequestUser, @Res() response: Response) {
    void (async () => {
      const record = await this.service.download(requireOrganizationId(user), id);
      response.setHeader('Content-Type', record.mimeType);
      response.setHeader('Content-Disposition', `attachment; filename="${record.fileName}"`);
      response.send(record.buffer);
    })();
  }

  @Post(':id/delete')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  remove(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.remove(requireOrganizationId(user), id, user);
  }
}