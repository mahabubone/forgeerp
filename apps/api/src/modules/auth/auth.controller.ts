import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { AuthService } from './auth.service';
import { LoginDto } from './dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
    return this.authService.login(dto, response);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard)
  logout(@CurrentUser() user: RequestUser, @Res({ passthrough: true }) response: Response) {
    return this.authService.logout(user, response);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: RequestUser) {
    return this.authService.me(user);
  }

  @Get('sessions')
  @UseGuards(AuthGuard)
  sessions(@CurrentUser() user: RequestUser) {
    return this.authService.listSessions(user.userId);
  }

  @Post('sessions/:id/revoke')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  revokeSession(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.authService.revokeSession(user.userId, id);
  }

  @Post('sessions/revoke-all')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  revokeAll(@CurrentUser() user: RequestUser) {
    return this.authService.revokeAllSessions(user.userId, user.sessionId);
  }
}
