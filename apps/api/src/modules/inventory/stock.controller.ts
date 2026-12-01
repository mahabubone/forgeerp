import { Controller, Get, Inject, Param, Post, Query, UseGuards, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { StockService } from './stock.service';
import { OpeningBalanceDto } from './dto';

@ApiTags('inventory:stock')
@Controller('stock')
@UseGuards(AuthGuard)
export class StockController {
  constructor(@Inject(StockService) private readonly stockService: StockService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(
    @Query('productId') productId: string | undefined,
    @Query('warehouseId') warehouseId: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.stockService.listBalances(requireOrganizationId(user), { productId, warehouseId });
  }

  @Get('products/:productId')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  product(@Param('productId') productId: string, @CurrentUser() user: RequestUser) {
    return this.stockService.getProductStock(requireOrganizationId(user), productId);
  }

  @Post('opening-balance')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.receive')
  openingBalance(@Body() dto: OpeningBalanceDto, @CurrentUser() user: RequestUser) {
    return this.stockService.postOpeningBalance(requireOrganizationId(user), dto, user);
  }
}

@ApiTags('inventory:movements')
@Controller('stock-movements')
@UseGuards(AuthGuard)
export class StockMovementsController {
  constructor(@Inject(StockService) private readonly stockService: StockService) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(
    @Query('productId') productId: string | undefined,
    @Query('warehouseId') warehouseId: string | undefined,
    @Query('movementType') movementType: string | undefined,
    @Query('fromDate') fromDate: string | undefined,
    @Query('toDate') toDate: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.stockService.listMovements(requireOrganizationId(user), {
      productId,
      warehouseId,
      movementType,
      fromDate,
      toDate,
    });
  }
}

@ApiTags('inventory:reconciliation')
@Controller('stock-balances')
@UseGuards(AuthGuard)
export class StockBalancesController {
  constructor(@Inject(StockService) private readonly stockService: StockService) {}

  @Get(':id/reconciliation')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  reconcile(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.stockService.reconcile(requireOrganizationId(user), id);
  }
}
