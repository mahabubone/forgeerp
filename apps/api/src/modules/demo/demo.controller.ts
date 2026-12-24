import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';
import { requireOrganizationId } from '../../common/org';
import type { RequestUser } from '../../common/context';
import { DemoProvisioningService } from './demo.service';

@ApiTags('demo')
@Controller('demo')
export class DemoController {
  constructor(@Inject(DemoProvisioningService) private readonly service: DemoProvisioningService) {}

  @Get('status')
  status() {
    return this.service.publicStatus();
  }

  @Post('start')
  @HttpCode(201)
  start(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body?: { role?: string },
  ) {
    return this.service.start(request.ip ?? 'unknown', response, body?.role);
  }

  @Get('session')
  @UseGuards(AuthGuard)
  session(@CurrentUser() user: RequestUser) {
    return this.service.status(user.sessionId);
  }

  @Post('role')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  role(@CurrentUser() user: RequestUser, @Body() body: { role?: string }) {
    return this.service.switchRole(
      user.sessionId,
      user.userId,
      requireOrganizationId(user),
      body?.role,
    );
  }

  @Post('end')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  end(@CurrentUser() user: RequestUser, @Res({ passthrough: true }) response: Response) {
    return this.service.end(user.sessionId, response);
  }
}
