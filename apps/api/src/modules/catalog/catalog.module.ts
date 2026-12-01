import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { UnitsController } from './units.controller';
import { UnitsService } from './units.service';

@Module({
  controllers: [UnitsController, CategoriesController, ProductsController],
  providers: [AuditService, UnitsService, CategoriesService, ProductsService],
  exports: [UnitsService, CategoriesService, ProductsService],
})
export class CatalogModule {}
