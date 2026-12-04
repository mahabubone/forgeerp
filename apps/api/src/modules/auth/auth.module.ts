import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { PasswordController } from './password.controller';
import { MfaService } from './mfa.service';
import { MfaController } from './mfa.controller';
import { EmailVerificationService } from './email-verification.service';
import { EmailVerificationController } from './email-verification.controller';
import { LoginThrottleService } from './login-throttle.service';
import { AuditService } from '../access/audit.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [AuthController, PasswordController, MfaController, EmailVerificationController],
  providers: [AuthService, PasswordService, MfaService, EmailVerificationService, LoginThrottleService, AuditService],
  exports: [AuthService, EmailVerificationService],
})
export class AuthModule {}
