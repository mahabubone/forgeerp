import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ProductsService } from './products.service';
import { CreateProductDto, UpdateProductDto, UpdateTrackingDto } from './dto';

@ApiTags('catalog:products')
@Controller('products')
@UseGuards(AuthGuard)
export class ProductsController {
  constructor(@Inject(ProductsService) private readonly productsService: ProductsService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  list(
    @Query('search') search: string | undefined,
    @Query('productType') productType: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Query('status') status: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.productsService.list(requireOrganizationId(user), {
      search,
      productType,
      categoryId,
      status,
    });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  create(@Body() dto: CreateProductDto, @CurrentUser() user: RequestUser) {
    return this.productsService.create(requireOrganizationId(user), dto, user);
  }

  @Get(':id/tracking')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  tracking(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.productsService.getTracking(requireOrganizationId(user), id);
  }

  @Patch(':id/tracking')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  updateTracking(
    @Param('id') id: string,
    @Body() dto: UpdateTrackingDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.productsService.updateTracking(requireOrganizationId(user), id, dto, user);
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.productsService.get(requireOrganizationId(user), id);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.productsService.update(requireOrganizationId(user), id, dto, user);
  }
}
