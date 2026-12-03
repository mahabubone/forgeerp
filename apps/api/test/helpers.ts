import { sql } from 'drizzle-orm';
import { db } from '../src/db/client';
import type { RequestUser } from '../src/common/context';

export function actorFor(
  userId: string,
  organizationId: string | null,
  permissions: string[] = [],
  sessionId = '00000000-0000-4000-8000-000000000000',
  branchId: string | null = null,
): RequestUser {
  return {
    userId,
    email: 'actor@example.test',
    sessionId,
    activeOrganizationId: organizationId,
    membershipId: null,
    branchId,
    mustChangePassword: false,
    permissions,
  };
}

export async function resetDatabase(): Promise<void> {
  await db.execute(sql`
    TRUNCATE TABLE
      audit_logs,
      membership_roles,
      sessions,
      memberships,
      roles,
      products,
      unit_conversions,
      units,
      categories,
      customers,
      suppliers,
      organizations,
      users
    RESTART IDENTITY CASCADE
  `);
}
