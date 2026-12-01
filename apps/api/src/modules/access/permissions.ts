import { and, eq } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { membershipRoles, roles } from '../../db/schema';

export function uniquePermissions(values: string[]): string[] {
  return [...new Set(values)];
}

export async function resolvePermissions(
  db: Database,
  membershipId: string,
): Promise<string[]> {
  const rows = await db
    .select({ permissions: roles.permissions })
    .from(membershipRoles)
    .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
    .where(and(eq(membershipRoles.membershipId, membershipId), eq(roles.status, 'active')));

  return uniquePermissions(rows.flatMap((row) => row.permissions));
}
