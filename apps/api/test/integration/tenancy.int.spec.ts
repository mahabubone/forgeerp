import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { ForbiddenException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { memberships, organizations as organizationsTable, users } from '../../src/db/schema';
import { isUniqueViolation } from '../../src/common/db-errors';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);

async function createUser(email: string) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: 'test-hash', fullName: 'Test User' })
    .returning();
  return user;
}

describe('organization tenancy (integration)', () => {
  beforeEach(resetDatabase);

  it('scopes organization lists to the authenticated user membership', async () => {
    const userA = await createUser('a@tenant.test');
    const userB = await createUser('b@tenant.test');
    const orgA = await orgService.create(
      { name: 'Org A', businessIdentifier: 'ORG-A', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
      actorFor(userA.id, null),
    );
    const orgB = await orgService.create(
      { name: 'Org B', businessIdentifier: 'ORG-B', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
      actorFor(userB.id, null),
    );

    expect((await orgService.listForUser(userA.id)).map((org) => org.id)).toEqual([orgA.id]);
    expect((await orgService.listForUser(userB.id)).map((org) => org.id)).toEqual([orgB.id]);
  });

  it('rejects settings changes against an organization other than the active context', async () => {
    const user = await createUser('actor@tenant.test');
    const orgA = await orgService.create(
      { name: 'Active Org', businessIdentifier: 'ACTIVE', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
      actorFor(user.id, null),
    );
    const orgB = await orgService.create(
      { name: 'Other Org', businessIdentifier: 'OTHER', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
      actorFor(user.id, null),
    );

    await expect(
      orgService.update(
        orgB.id,
        { name: 'Hacked' },
        actorFor(user.id, orgA.id, ['org.manage']),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const [unchanged] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.id, orgB.id));
    expect(unchanged.name).toBe('Other Org');
  });

  it('enforces one membership per user and organization', async () => {
    const user = await createUser('member@tenant.test');
    const org = await orgService.create(
      { name: 'Member Org', businessIdentifier: 'MEMBER', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
      actorFor(user.id, null),
    );

    const [membership] = await db.select().from(memberships).where(eq(memberships.userId, user.id));
    expect(membership.organizationId).toBe(org.id);

    let duplicateError: unknown;
    try {
      await db
        .insert(memberships)
        .values({ organizationId: org.id, userId: user.id, status: 'active' });
    } catch (error) {
      duplicateError = error;
    }
    expect(isUniqueViolation(duplicateError)).toBe(true);
  });
});
