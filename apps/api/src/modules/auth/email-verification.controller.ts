import { Body, Controller, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';
import type { RequestUser } from '../../common/context';
import { EmailVerificationService } from './email-verification.service';
import { ResendVerificationDto, VerifyEmailDto } from './email-verification-dto';

@ApiTags('auth:email-verification')
@Controller('auth/email')
export class EmailVerificationController {
  constructor(@Inject(EmailVerificationService) private readonly service: EmailVerificationService) {}

  @Post('verify')
  @HttpCode(200)
  verify(@Body() dto: VerifyEmailDto) {
    return this.service.verify(dto.token);
  }

  @Post('resend')
  @HttpCode(202)
  @UseGuards(AuthGuard)
  resend(@Body() dto: ResendVerificationDto, @CurrentUser() user: RequestUser) {
    return this.service.issue(user.userId, dto.email);
  }
}
