import { beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { memberships, sessions, users } from '../../src/db/schema';
import { hashPassword, generateSessionToken, hashToken } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { MembersService } from '../../src/modules/access/members.service';
import { actorFor, resetDatabase } from '../helpers';

const service = new MembersService(db, new AuditService(db), { issue: async () => ({ ok: true }) } as never);

async function seed() {
  const [admin] = await db.insert(users).values({
    email: `admin-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('Password!123'),
    fullName: 'Admin',
  }).returning();
  const [organization] = await db.insert((await import('../../src/db/schema')).organizations).values({
    name: 'Onboarding Org', businessIdentifier: `ONB-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  const schema = await import('../../src/db/schema');
  await db.insert(schema.branches).values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true });
  const [membership] = await db.insert(memberships).values({ organizationId: organization.id, userId: admin.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Organization Owner', permissions: ['user.manage'] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  return { admin, organization, roleId: role.id };
}

describe('account onboarding (integration)', () => {
  beforeEach(resetDatabase);

  it('creates a new account and membership with forced password change', async () => {
    const { organization, roleId, admin } = await seed();
    const invited = await service.inviteNew(
      organization.id,
      { email: 'new.user@test.local', fullName: 'New User', roleIds: [roleId] },
      actorFor(admin.id, organization.id, ['user.manage']),
    );
    expect(invited.email).toBe('new.user@test.local');
    const [user] = await db.select().from(users).where(eq(users.email, invited.email));
    expect(user.mustChangePassword).toBe(true);
    const member = await db.select().from(memberships).where(and(eq(memberships.organizationId, organization.id), eq(memberships.userId, user.id)));
    expect(member).toHaveLength(1);
  });

  it('rejects inviting an existing email', async () => {
    const { organization, roleId, admin } = await seed();
    await expect(
      service.inviteNew(organization.id, { email: admin.email, fullName: 'Dup', roleIds: [roleId] }, actorFor(admin.id, organization.id, ['user.manage'])),
    ).rejects.toThrow('already exists');
  });

  it('deactivation revokes sessions and blocks the last owner', async () => {
    const { organization, roleId, admin } = await seed();
    await db.insert(sessions).values({ userId: admin.id, tokenHash: hashToken(generateSessionToken()), expiresAt: new Date(Date.now() + 60000) });
    await expect(
      service.deactivateUser(organization.id, admin.id, actorFor(admin.id, organization.id, ['user.manage'])),
    ).rejects.toThrow('last organization owner');

    const invited = await service.inviteNew(organization.id, { email: 'second@test.local', fullName: 'Second', roleIds: [roleId] }, actorFor(admin.id, organization.id, ['user.manage']));
    await db.insert(sessions).values({ userId: invited.userId, tokenHash: hashToken(generateSessionToken()), expiresAt: new Date(Date.now() + 60000) });
    await service.deactivateUser(organization.id, invited.userId, actorFor(admin.id, organization.id, ['user.manage']));
    const revoked = await db.select().from(sessions).where(eq(sessions.userId, invited.userId));
    expect(revoked.every((row) => row.revokedAt !== null)).toBe(true);
  });

  it('deactivating in one organization preserves membership and sessions in another', async () => {
    const { organization, roleId, admin } = await seed();
    const invited = await service.inviteNew(
      organization.id,
      { email: 'multi.org@test.local', fullName: 'Multi Org', roleIds: [roleId] },
      actorFor(admin.id, organization.id, ['user.manage']),
    );
    const schema = await import('../../src/db/schema');
    const [otherOrg] = await db
      .insert(schema.organizations)
      .values({ name: 'Other Org', businessIdentifier: 'ONB-OTHER', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
      .returning();
    await db.insert(memberships).values({ organizationId: otherOrg.id, userId: invited.userId, status: 'active' });
    await db.insert(sessions).values([
      {
        userId: invited.userId,
        tokenHash: hashToken(generateSessionToken()),
        activeOrganizationId: organization.id,
        expiresAt: new Date(Date.now() + 60000),
      },
      {
        userId: invited.userId,
        tokenHash: hashToken(generateSessionToken()),
        activeOrganizationId: otherOrg.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    ]);

    await service.deactivateUser(organization.id, invited.userId, actorFor(admin.id, organization.id, ['user.manage']));

    const [user] = await db.select().from(users).where(eq(users.id, invited.userId));
    expect(user.status).toBe('active');
    const membershipsForUser = await db.select().from(memberships).where(eq(memberships.userId, invited.userId));
    expect(membershipsForUser.find((row) => row.organizationId === organization.id)?.status).toBe('inactive');
    expect(membershipsForUser.find((row) => row.organizationId === otherOrg.id)?.status).toBe('active');
    const sessionRows = await db.select().from(sessions).where(eq(sessions.userId, invited.userId));
    expect(sessionRows.find((row) => row.activeOrganizationId === organization.id)?.revokedAt).not.toBeNull();
    expect(sessionRows.find((row) => row.activeOrganizationId === otherOrg.id)?.revokedAt).toBeNull();
  });

  it('updates a user profile without changing identity authority', async () => {
    const { admin } = await seed();
    const result = await service.updateProfile(admin.id, { fullName: 'Renamed Admin', email: admin.email });
    expect(result.fullName).toBe('Renamed Admin');
  });
});