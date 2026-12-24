import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { organizations, reportSubscriptions, salesInvoices, stockBalances } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { isValidFrequency } from '../reporting/schedule-math';
import { EmailService } from '../email/email.service';

@Injectable()
export class ReportScheduleService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(EmailService) private readonly email: EmailService,
  ) {}

  list(organizationId: string, userId: string) {
    return this.db
      .select()
      .from(reportSubscriptions)
      .where(and(eq(reportSubscriptions.organizationId, organizationId), eq(reportSubscriptions.userId, userId)));
  }

  async create(organizationId: string, user: RequestUser, input: { report: string; frequency: string; recipients: string[] }) {
    if (!isValidFrequency(input.frequency)) throw new BadRequestException('Invalid frequency');
    if (input.recipients.length === 0) throw new BadRequestException('At least one recipient is required');
    const [created] = await this.db
      .insert(reportSubscriptions)
      .values({
        organizationId,
        userId: user.userId,
        report: input.report,
        frequency: input.frequency,
        recipients: input.recipients,
      })
      .returning();
    return created;
  }

  async remove(organizationId: string, id: string, userId: string) {
    const [subscription] = await this.db
      .select()
      .from(reportSubscriptions)
      .where(
        and(
          eq(reportSubscriptions.id, id),
          eq(reportSubscriptions.organizationId, organizationId),
          eq(reportSubscriptions.userId, userId),
        ),
      )
      .limit(1);
    if (!subscription) throw new NotFoundException('Subscription not found');
    await this.db.delete(reportSubscriptions).where(eq(reportSubscriptions.id, id));
    return { ok: true as const };
  }

  async runDue(now = new Date()) {
    const subscriptions = await this.db
      .select()
      .from(reportSubscriptions)
      .where(eq(reportSubscriptions.status, 'active'));
    for (const subscription of subscriptions) {
      if (!isDueValue(subscription.lastRunAt, now, subscription.frequency)) continue;
      const [organization] = await this.db
        .select({ name: organizations.name })
        .from(organizations)
        .where(eq(organizations.id, subscription.organizationId))
        .limit(1);
      const summary = await this.summarize(subscription.organizationId, subscription.report);
      for (const recipient of subscription.recipients) {
        await this.email.send(subscription.organizationId, {
          to: recipient,
          template: 'report_summary',
          values: {
            report: subscription.report,
            organization: organization?.name ?? 'your organization',
            summary,
            generatedAt: now.toISOString(),
          },
        });
      }
      await this.db
        .update(reportSubscriptions)
        .set({ lastRunAt: now })
        .where(eq(reportSubscriptions.id, subscription.id));
    }
    return subscriptions.length;
  }

  /** Concise, truthful content for the scheduled report email (full data stays in CSV exports). */
  private async summarize(organizationId: string, report: string): Promise<string> {
    if (report === 'stock') {
      const rows = await this.db
        .select({ id: stockBalances.id })
        .from(stockBalances)
        .where(eq(stockBalances.organizationId, organizationId));
      return `${rows.length} stock balance record(s) are available in Stock Overview.`;
    }
    if (report === 'sales') {
      const rows = await this.db
        .select({ id: salesInvoices.id, status: salesInvoices.status })
        .from(salesInvoices)
        .where(eq(salesInvoices.organizationId, organizationId));
      const posted = rows.filter((row) => row.status === 'POSTED').length;
      return `${rows.length} sales invoice(s), ${posted} posted.`;
    }
    return `Report "${report}" is available in Reports.`;
  }
}

function isDueValue(lastRunAt: Date | null, now: Date, frequency: string): boolean {
  if (!lastRunAt) return true;
  const hours = (now.getTime() - lastRunAt.getTime()) / 3600000;
  if (frequency === 'daily') return hours >= 24;
  if (frequency === 'weekly') return hours >= 168;
  return hours >= 672;
}