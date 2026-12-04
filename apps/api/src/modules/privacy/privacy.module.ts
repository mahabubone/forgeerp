import { Module } from '@nestjs/common';
import { AuditService } from '../access/audit.service';
import { PrivacyController } from './privacy.controller';
import { PrivacyService } from './privacy.service';

@Module({ controllers: [PrivacyController], providers: [PrivacyService, AuditService] })
export class PrivacyModule {}
