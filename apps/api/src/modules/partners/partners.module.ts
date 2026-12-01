import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { CustomersController } from './customers.controller';
import { PartnersService } from './partners.service';
import { SuppliersController } from './suppliers.controller';

@Module({
  controllers: [CustomersController, SuppliersController],
  providers: [AuditService, PartnersService],
  exports: [PartnersService],
})
export class PartnersModule {}
