import { beforeEach, describe, expect, it } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { Response } from 'express';
import { db } from '../../src/db/client';
import { memberships, organizations, sessions, users } from '../../src/db/schema';
import { hashPassword, hashToken, verifyPassword } from '../../src/common/crypto';
import { AuthService } from '../../src/modules/auth/auth.service';
import { AuditService } from '../../src/modules/access/audit.service';
import { MfaService } from '../../src/modules/auth/mfa.service';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from '../../src/common/context';
import { actorFor, resetDatabase } from '../helpers';

const auditService = new AuditService(db);
const auth = new AuthService(
  db,
  auditService,
  { isThrottled: async () => false, recordFailure: async () => {}, clear: async () => {} } as never,
  new MfaService(db, auditService),
);

function fakeResponse() {
  const cookies: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const response = {
    cookie: (name: string, value: string, options: Record<string, unknown>) => {
      cookies.push({ name, value, options });
    },
    clearCookie: (name: string) => {
      cookies.push({ name, value: '', options: { cleared: true } });
    },
  } as unknown as Response;
  return { response, cookies };
}

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'security@tenant.test', passwordHash: await hashPassword('correct-horse'), fullName: 'Security' })
    .returning();
  const [organization] = await db
    .insert(organizations)
    .values({ name: 'Security Org', businessIdentifier: 'SEC-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  await db.insert(memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' });
  return { user, organization };
}

describe('authentication security (integration)', () => {
  beforeEach(resetDatabase);

  it('sets hardened session cookie flags on login', async () => {
    await seed();
    const { response, cookies } = fakeResponse();
    await auth.login({ email: 'security@tenant.test', password: 'correct-horse' }, response);

    expect(cookies[0].name).toBe(SESSION_COOKIE);
    expect(cookies[0].options.httpOnly).toBe(true);
    expect(cookies[0].options.sameSite).toBe('lax');
    expect(cookies[0].options.maxAge).toBe(SESSION_TTL_SECONDS * 1000);

    const [session] = await db.select().from(sessions);
    expect(session.tokenHash).toBe(hashToken(cookies[0].value));
    expect(session.tokenHash).not.toBe(cookies[0].value);
  });

  it('rejects wrong credentials and inactive users', async () => {
    const { user } = await seed();
    const { response } = fakeResponse();
    await expect(auth.login({ email: user.email, password: 'wrong' }, response)).rejects.toBeInstanceOf(UnauthorizedException);

    await db.update(users).set({ status: 'inactive' }).where(eq(users.id, user.id));
    await expect(auth.login({ email: user.email, password: 'correct-horse' }, response)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(await verifyPassword('correct-horse', (await db.select().from(users).where(eq(users.id, user.id)))[0].passwordHash)).toBe(true);
  });

  it('revokes the session on logout', async () => {
    await seed();
    const { response, cookies } = fakeResponse();
    await auth.login({ email: 'security@tenant.test', password: 'correct-horse' }, response);
    const [session] = await db.select().from(sessions);

    await auth.logout(actorFor(session.userId, session.activeOrganizationId, [], session.id), response);
    const [revoked] = await db.select().from(sessions).where(eq(sessions.id, session.id));
    expect(revoked.revokedAt).not.toBeNull();
    expect(cookies.at(-1)?.options.cleared).toBe(true);
  });

  it('ignores a second logout for an already revoked session', async () => {
    await seed();
    const { response } = fakeResponse();
    await auth.login({ email: 'security@tenant.test', password: 'correct-horse' }, response);
    const [session] = await db.select().from(sessions);
    const actor = actorFor(session.userId, session.activeOrganizationId, [], session.id);
    await auth.logout(actor, response);
    await auth.logout(actor, response);
    const rows = await db.select().from(sessions).where(and(eq(sessions.id, session.id)));
    expect(rows).toHaveLength(1);
  });
});