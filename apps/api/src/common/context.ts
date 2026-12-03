import type { Request } from 'express';

export interface RequestUser {
  userId: string;
  email: string;
  sessionId: string;
  activeOrganizationId: string | null;
  membershipId: string | null;
  branchId: string | null;
  mustChangePassword: boolean;
  permissions: string[];
}

export interface AuthedRequest extends Request {
  user?: RequestUser;
}

export const SESSION_COOKIE = 'forgerp_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12;
