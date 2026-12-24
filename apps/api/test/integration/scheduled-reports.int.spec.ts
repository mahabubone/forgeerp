import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../src/db/client';
import { emailSettings, reportSubscriptions, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { EmailService } from '../../src/modules/email/email.service';
import { ReportScheduleService } from '../../src/modules/reporting/report-schedule.service';
import { actorFor, resetDatabase } from '../helpers';

const email = new EmailService(db);
const service = new ReportScheduleService(db, email);

async function seed() {
  const [user] = await db.insert(users).values({
    email: `report-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('Password!123'),
    fullName: 'Report',
  }).returning();
  const [organization] = await db.insert((await import('../../src/db/schema')).organizations).values({
    name: 'Report Org', businessIdentifier: `REP-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  await db.insert(emailSettings).values({ organizationId: organization.id, host: 'localhost', port: 1025, fromAddress: 'no-reply@forgerp.local' });
  const sent: unknown[] = [];
  const original = email.send.bind(email);
  email.send = async (orgId: string, input: { to: string; template: string; values: Record<string, string> }) => {
    sent.push({ orgId, input });
    return { id: 'stub' } as never;
  };
  return { user, organization, sent, original };
}

describe('scheduled reports (integration)', () => {
  beforeEach(resetDatabase);

  it('creates, lists, and removes subscriptions', async () => {
    const { user, organization } = await seed();
    const created = await service.create(organization.id, actorFor(user.id, organization.id), {
      report: 'stock', frequency: 'daily', recipients: ['ops@example.test'],
    });
    expect(created.frequency).toBe('daily');
    expect(await service.list(organization.id, user.id)).toHaveLength(1);
    await service.remove(organization.id, created.id, user.id);
    expect(await service.list(organization.id, user.id)).toHaveLength(0);
  });

  it('sends due subscriptions and updates lastRunAt', async () => {
    const { user, organization, sent } = await seed();
    await service.create(organization.id, actorFor(user.id, organization.id), {
      report: 'stock', frequency: 'daily', recipients: ['ops@example.test'],
    });
    const count = await service.runDue();
    expect(count).toBe(1);
    expect(sent).toHaveLength(1);
    const message = sent[0] as { input: { template: string; values: Record<string, string> } };
    expect(message.input.template).toBe('report_summary');
    expect(message.input.values.report).toBe('stock');
    expect(message.input.values.summary).toContain('stock balance');
    expect(message.input.values.generatedAt).toBeTruthy();
    const [subscription] = await db.select().from(reportSubscriptions);
    expect(subscription.lastRunAt).not.toBeNull();
  });

  it('rejects invalid frequency and empty recipients', async () => {
    const { user, organization } = await seed();
    await expect(service.create(organization.id, actorFor(user.id, organization.id), { report: 'stock', frequency: 'hourly', recipients: ['a@b.test'] })).rejects.toThrow('Invalid frequency');
    await expect(service.create(organization.id, actorFor(user.id, organization.id), { report: 'stock', frequency: 'daily', recipients: [] })).rejects.toThrow('At least one recipient');
  });
});