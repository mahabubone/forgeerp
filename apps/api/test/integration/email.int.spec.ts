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

  it('uses global SMTP config without per-org settings and never sends to demo.invalid recipients', async () => {
    const { org } = await seed();
    const previous = { provider: process.env.EMAIL_PROVIDER, host: process.env.SMTP_HOST, user: process.env.SMTP_USER };
    process.env.EMAIL_PROVIDER = 'smtp';
    process.env.SMTP_HOST = 'smtp-relay.brevo.com';
    process.env.SMTP_USER = 'ca8cbf001@smtp-brevo.com';
    try {
      const demoDelivery = await email.send(org.id, {
        to: 'demo-abc@demo.invalid',
        template: 'password_reset',
        values: { token: 'abc' },
      });
      expect(demoDelivery.status).toBe('SENT');
      expect(demoDelivery.attempts).toBe(0);

      const sent: unknown[] = [];
      const transport = {
        sendMail: async (message: unknown) => {
          sent.push(message);
          return { accepted: [] };
        },
      } as never;
      const realDelivery = await email.send(org.id, {
        to: 'portfolio@example.test',
        template: 'email_verification',
        values: { link: 'https://forgerp-demo.netlify.app/verify-email?token=abc' },
      }, transport);
      expect(realDelivery.status).toBe('SENT');
      expect(sent).toHaveLength(1);
      expect((sent[0] as { from: string }).from).toBe('ca8cbf001@smtp-brevo.com');
    } finally {
      for (const [key, value] of [
        ['EMAIL_PROVIDER', previous.provider],
        ['SMTP_HOST', previous.host],
        ['SMTP_USER', previous.user],
      ] as const) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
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