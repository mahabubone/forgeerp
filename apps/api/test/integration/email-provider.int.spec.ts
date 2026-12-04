import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { emailDeliveries, emailSettings } from '../../src/db/schema';
import { EmailService } from '../../src/modules/email/email.service';
import { resetDatabase } from '../helpers';

const service = new EmailService(db);

async function seed() {
  const [organization] = await db.insert((await import('../../src/db/schema')).organizations).values({
    name: 'Provider Org', businessIdentifier: `PROV-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  await db.insert(emailSettings).values({
    organizationId: organization.id,
    host: 'localhost',
    port: 1025,
    fromAddress: 'no-reply@forgerp.local',
  });
  return organization;
}

describe('email provider (integration)', () => {
  beforeEach(resetDatabase);

  it('reports a redacted provider', () => {
    const provider = service.provider();
    expect(['local', 'smtp']).toContain(provider.provider);
    expect(JSON.stringify(provider)).not.toContain('password');
  });

  it('verifies a transport without leaking failures', async () => {
    const ok = await service.verifyConnection({ verify: async () => true } as never);
    expect(ok.ok).toBe(true);
    const failed = await service.verifyConnection({ verify: async () => { throw new Error('secret'); } } as never);
    expect(failed.ok).toBe(false);
    expect(JSON.stringify(failed)).not.toContain('secret');
  });

  it('sends through a supplied transport and records delivery', async () => {
    const organization = await seed();
    const sent: unknown[] = [];
    const delivery = await service.send(organization.id, {
      to: 'user@example.test', template: 'notification_digest', values: { count: '1' },
    }, { sendMail: async (message: unknown) => { sent.push(message); } } as never);
    expect(delivery.status).toBe('SENT');
    expect(sent).toHaveLength(1);
    const rows = await db.select().from(emailDeliveries).where(eq(emailDeliveries.id, delivery.id));
    expect(rows).toHaveLength(1);
  });
});