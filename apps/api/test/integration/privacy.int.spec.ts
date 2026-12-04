import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { memberships, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { PrivacyService } from '../../src/modules/privacy/privacy.service';
import { resetDatabase } from '../helpers';

const service = new PrivacyService(db, new AuditService(db));

async function seed() {
  const [user] = await db.insert(users).values({
    email: `privacy-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('Password!123'),
    fullName: 'Privacy User',
  }).returning();
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({
    name: 'Privacy Org', businessIdentifier: `PRIV-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  await db.insert(memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' });
  return { user, organization };
}

describe('personal data lifecycle (integration)', () => {
  beforeEach(resetDatabase);

  it('exports personal data for the active organization', async () => {
    const { user, organization } = await seed();
    const result = await service.export(organization.id, user.id);
    expect(result.user.email).toBe(user.email);
    expect(result.memberships).toHaveLength(1);
  });

  it('anonymizes personal data but preserves membership history', async () => {
    const { user, organization } = await seed();
    await service.anonymize(organization.id, user.id, user.id);
    const [updated] = await db.select().from(users).where(eq(users.id, user.id));
    expect(updated.fullName).toBe('Deleted user');
    expect(updated.status).toBe('inactive');
    const [membership] = await db.select().from(memberships).where(eq(memberships.userId, user.id));
    expect(membership.status).toBe('inactive');
  });
});