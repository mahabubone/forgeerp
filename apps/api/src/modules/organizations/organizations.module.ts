import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, AuditService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
