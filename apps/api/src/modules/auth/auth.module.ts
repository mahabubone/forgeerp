import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { PasswordController } from './password.controller';
import { MfaService } from './mfa.service';
import { MfaController } from './mfa.controller';
import { AuditService } from '../access/audit.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [AuthController, PasswordController, MfaController],
  providers: [AuthService, PasswordService, MfaService, AuditService],
  exports: [AuthService],
})
export class AuthModule {}
