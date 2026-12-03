import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { auditLogs, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { AuditQueryService } from '../../src/modules/reporting/audit-query.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const query = new AuditQueryService(db);
const orgService = new OrganizationsService(db, audit);

async function seed() {
  const [user] = await db.insert(users).values({ email: `audit-${Math.random().toString(36).slice(2)}@test.local`, passwordHash: await hashPassword('Password!123'), fullName: 'Audit' }).returning();
  const org = await orgService.create(
    { name: 'Audit Org', businessIdentifier: `AUD-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  return { user, org, actor: actorFor(user.id, org.id, ['audit.view']) };
}

describe('audit retention and immutability (integration)', () => {
  beforeEach(resetDatabase);

  it('stores and exports audit entries', async () => {
    const { org, actor } = await seed();
    await audit.record({
      organizationId: org.id,
      actorId: actor.userId,
      action: 'test.action',
      entityType: 'test',
      entityId: 'e1',
      summary: 'Visible',
    });
    const rows = await query.list(org.id, { action: 'test.action' });
    expect(rows).toHaveLength(1);
    const csv = await query.exportCsv(org.id);
    expect(csv).toContain('Visible');
  });

  it('enforces append-only at the database level', async () => {
    const { org, actor } = await seed();
    await audit.record({
      organizationId: org.id,
      actorId: actor.userId,
      action: 'test.immutable',
      entityType: 'test',
      entityId: 'e2',
    });
    const [entry] = await db.select().from(auditLogs).where(eq(auditLogs.action, 'test.immutable'));
    await expect(
      db.update(auditLogs).set({ summary: 'edited' }).where(eq(auditLogs.action, 'test.immutable')),
    ).rejects.toThrow();
    await expect(entry.summary).toBeNull();
  });

  it('saves a retention policy and archives expired entries', async () => {
    const { org } = await seed();
    const saved = await query.savePolicy(org.id, 60);
    expect(saved.retentionDays).toBe(60);
    const cutoff = await query.archiveExpired(org.id, new Date('2026-12-03T12:00:00Z'));
    expect(cutoff.toISOString()).toBe('2026-10-04T12:00:00.000Z');
    expect((await query.policy(org.id)).archivedBefore).not.toBeNull();
  });
});

