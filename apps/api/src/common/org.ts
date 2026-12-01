import { ForbiddenException } from '@nestjs/common';
import type { RequestUser } from './context';

export function requireOrganizationId(user: RequestUser): string {
  if (!user.activeOrganizationId) {
    throw new ForbiddenException('No active organization');
  }
  return user.activeOrganizationId;
}
