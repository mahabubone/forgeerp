import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { BranchesController } from './branches.controller';
import { BranchesService } from './branches.service';

@Module({
  controllers: [BranchesController],
  providers: [AuditService, BranchesService],
  exports: [BranchesService],
})
export class BranchesModule {}