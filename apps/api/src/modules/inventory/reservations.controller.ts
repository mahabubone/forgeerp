import { Body, Controller, Get, Inject, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto, ReleaseReservationDto } from './dto';

@ApiTags('inventory:reservations')
@Controller('reservations')
@UseGuards(AuthGuard)
export class ReservationsController {
  constructor(
    @Inject(ReservationsService) private readonly reservationsService: ReservationsService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.view')
  list(
    @Query('productId') productId: string | undefined,
    @Query('warehouseId') warehouseId: string | undefined,
    @Query('status') status: string | undefined,
    @Query('sourceReference') sourceReference: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reservationsService.list(requireOrganizationId(user), {
      productId,
      warehouseId,
      status,
      sourceReference,
    });
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.issue')
  reserve(@Body() dto: CreateReservationDto, @CurrentUser() user: RequestUser) {
    return this.reservationsService.reserve(requireOrganizationId(user), dto, user);
  }

  @Post(':id/release')
  @UseGuards(PermissionGuard)
  @RequirePermission('inventory.issue')
  release(
    @Param('id') id: string,
    @Body() dto: ReleaseReservationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.reservationsService.release(requireOrganizationId(user), id, dto, user);
  }
}
