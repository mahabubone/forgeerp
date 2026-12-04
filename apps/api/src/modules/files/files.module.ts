import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';

@Module({ controllers: [FilesController], providers: [FilesService, AuditService] })
export class FilesModule {}