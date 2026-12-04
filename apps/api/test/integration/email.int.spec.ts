import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { emailDeliveries, users } from '../../src/db/schema';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { AuditService } from '../../src/modules/access/audit.service';
import { EmailService } from '../../src/modules/email/email.service';
import { actorFor, resetDatabase } from '../helpers';

const orgService = new OrganizationsService(db, new AuditService(db));
const email = new EmailService(db);

async function seed() {
  const [user] = await db.insert(users).values({ email: 'mail@tenant.test', passwordHash: 'test', fullName: 'Mail' }).returning();
  const org = await orgService.create(
    { name: 'Mail Org', businessIdentifier: 'MAIL-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  return { org, actor: actorFor(user.id, org.id, ['org.view', 'org.manage', 'notif.view']) };
}

describe('email delivery (integration)', () => {
  beforeEach(resetDatabase);

  it('sends through a supplied transport and records the delivery', async () => {
    const { org } = await seed();
    await email.saveSettings(org.id, { host: 'localhost', port: 1025, fromAddress: 'no-reply@forgerp.local', secure: false });
    const sent: unknown[] = [];
    const transport = { sendMail: async (message: unknown) => { sent.push(message); return { accepted: [] }; } } as never;

    const delivery = await email.send(org.id, {
      to: 'user@example.test',
      template: 'notification_digest',
      values: { count: '2' },
    }, transport);

    expect(delivery.status).toBe('SENT');
    expect(sent).toHaveLength(1);
    const rows = await db.select().from(emailDeliveries).where(eq(emailDeliveries.id, delivery.id));
    expect(rows[0].status).toBe('SENT');
  });

  it('records a failed send without leaking the error', async () => {
    const { org } = await seed();
    await email.saveSettings(org.id, { host: 'localhost', port: 1025, fromAddress: 'no-reply@forgerp.local', secure: false });
    const transport = { sendMail: async () => { throw new Error('smtp-secret'); } } as never;
    await expect(
      email.send(org.id, { to: 'user@example.test', template: 'password_reset', values: { token: 'abc' } }, transport),
    ).rejects.toThrow('Email delivery failed');
    const [delivery] = await db.select().from(emailDeliveries);
    expect(delivery.lastError).not.toContain('smtp-secret');
    expect(delivery.status).toBe('FAILED');
  });
});