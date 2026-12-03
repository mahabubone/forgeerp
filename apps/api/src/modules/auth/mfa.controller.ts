import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { MfaService } from './mfa.service';
import { VerifyMfaDto } from './mfa-dto';

@ApiTags('auth:mfa')
@Controller('auth/mfa')
export class MfaController {
  constructor(@Inject(MfaService) private readonly service: MfaService) {}

  @Get('status')
  @UseGuards(AuthGuard)
  status(@CurrentUser() user: RequestUser) {
    return this.service.status(user.userId);
  }

  @Post('enroll')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  enroll(@CurrentUser() user: RequestUser) {
    return this.service.enroll(user.userId);
  }

  @Post('verify')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  verify(@Body() dto: VerifyMfaDto, @CurrentUser() user: RequestUser) {
    return this.service.verifyEnrollment(user.userId, dto.code);
  }

  @Post('disable')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  disable(@CurrentUser() user: RequestUser) {
    return this.service.disable(user.userId);
  }
}