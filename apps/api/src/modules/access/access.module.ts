import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  controllers: [MembersController, RolesController],
  providers: [AuditService, MembersService, RolesService],
  exports: [AuditService, MembersService, RolesService],
})
export class AccessModule {}
