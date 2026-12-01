import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { RequestUser } from './context';

export const PERMISSION_KEY = 'forgerp:required_permission';

export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_KEY, permission);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestUser =>
    context.switchToHttp().getRequest<{ user: RequestUser }>().user,
);
