import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { reportSubscriptions } from '../../db/schema';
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
      for (const recipient of subscription.recipients) {
        await this.email.send(subscription.organizationId, {
          to: recipient,
          template: 'notification_digest',
          values: { count: subscription.report },
        });
      }
      await this.db
        .update(reportSubscriptions)
        .set({ lastRunAt: now })
        .where(eq(reportSubscriptions.id, subscription.id));
    }
    return subscriptions.length;
  }
}

function isDueValue(lastRunAt: Date | null, now: Date, frequency: string): boolean {
  if (!lastRunAt) return true;
  const hours = (now.getTime() - lastRunAt.getTime()) / 3600000;
  if (frequency === 'daily') return hours >= 24;
  if (frequency === 'weekly') return hours >= 168;
  return hours >= 672;
}