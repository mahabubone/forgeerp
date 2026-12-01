import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto';

@ApiTags('catalog:categories')
@Controller('categories')
@UseGuards(AuthGuard)
export class CategoriesController {
  constructor(@Inject(CategoriesService) private readonly categoriesService: CategoriesService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.view')
  list(@Query('status') status: string | undefined, @CurrentUser() user: RequestUser) {
    return this.categoriesService.list(requireOrganizationId(user), status);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  create(@Body() dto: CreateCategoryDto, @CurrentUser() user: RequestUser) {
    return this.categoriesService.create(requireOrganizationId(user), dto, user);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('product.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.categoriesService.update(requireOrganizationId(user), id, dto, user);
  }
}
