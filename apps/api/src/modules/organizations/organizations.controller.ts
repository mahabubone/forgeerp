import { Body, Controller, Get, Param, Patch, Post, UseGuards, Inject } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionGuard } from '../../common/guards';
import { CurrentUser, RequirePermission } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { OrganizationsService } from './organizations.service';
import { CreateOrganizationDto, UpdateOrganizationDto } from './dto';

@ApiTags('organizations')
@Controller('organizations')
@UseGuards(AuthGuard)
export class OrganizationsController {
  constructor(@Inject(OrganizationsService) private readonly organizationsService: OrganizationsService) {}

  @Post()
  create(@Body() dto: CreateOrganizationDto, @CurrentUser() user: RequestUser) {
    return this.organizationsService.create(dto, user);
  }

  @Get('me')
  list(@CurrentUser() user: RequestUser) {
    return this.organizationsService.listForUser(user.userId);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission('org.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.organizationsService.update(id, dto, user);
  }

  @Post(':id/activate')
  activate(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.organizationsService.activate(id, user);
  }
}
