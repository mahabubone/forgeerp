import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import * as nodemailer from 'nodemailer';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { emailDeliveries, emailSettings } from '../../db/schema';
import { isValidEmail, renderTemplate } from './email-templates';
import { redactedProvider, resolveEmailProvider, verifySmtpConnection } from './email-provider';

export interface SendEmailInput {
  to: string;
  template: string;
  values: Record<string, string>;
}

@Injectable()
export class EmailService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async getSettings(organizationId: string) {
    const [settings] = await this.db
      .select()
      .from(emailSettings)
      .where(eq(emailSettings.organizationId, organizationId))
      .limit(1);
    return settings ?? null;
  }

  async saveSettings(
    organizationId: string,
    value: { host: string; port: number; fromAddress: string; secure: boolean },
  ) {
    if (!isValidEmail(value.fromAddress)) throw new BadRequestException('Invalid from address');
    const existing = await this.getSettings(organizationId);
    if (existing) {
      const [updated] = await this.db
        .update(emailSettings)
        .set({ ...value, status: 'active', updatedAt: new Date() })
        .where(eq(emailSettings.organizationId, organizationId))
        .returning();
      return updated;
    }
    const [created] = await this.db
      .insert(emailSettings)
      .values({ organizationId, ...value })
      .returning();
    return created;
  }

  async send(organizationId: string, input: SendEmailInput, transport?: nodemailer.Transporter) {
    if (!isValidEmail(input.to)) throw new BadRequestException('Invalid recipient address');
    const rendered = renderTemplate(input.template, input.values);
    const provider = resolveEmailProvider();
    const settings = await this.getSettings(organizationId);
    const usesGlobalProvider = provider.provider === 'smtp' || provider.provider === 'demo';
    if (!usesGlobalProvider && (!settings || settings.status !== 'active')) {
      throw new BadRequestException('Email is not configured for this organization');
    }

    const [delivery] = await this.db
      .insert(emailDeliveries)
      .values({
        organizationId,
        toAddress: input.to.trim().toLowerCase(),
        subject: rendered.subject,
        template: input.template,
        status: 'PENDING',
      })
      .returning();

    // Demo workspace identities must never trigger real outbound mail.
    const simulatedRecipient = /@(demo\.invalid|invalid\.local)$/i.test(delivery.toAddress);
    if ((provider.provider === 'demo' || simulatedRecipient) && !transport) {
      // Simulated delivery: record the event without contacting any external service.
      await this.db
        .update(emailDeliveries)
        .set({
          status: 'SENT',
          attempts: 0,
          lastError: 'Simulated delivery — no external message sent',
        })
        .where(eq(emailDeliveries.id, delivery.id));
      return this.getDelivery(organizationId, delivery.id);
    }
    const activeTransport =
      transport ??
      nodemailer.createTransport({
        host: provider.host,
        port: provider.port,
        secure: provider.secure,
        ...(provider.user && provider.password
          ? { auth: { user: provider.user, pass: provider.password } }
          : {}),
      });
    const from = provider.from ?? provider.user ?? settings?.fromAddress ?? 'no-reply@forgerp.local';

    try {
      await activeTransport.sendMail({
        from,
        to: delivery.toAddress,
        subject: rendered.subject,
        text: rendered.text,
      });
      await this.db
        .update(emailDeliveries)
        .set({ status: 'SENT', attempts: 1 })
        .where(eq(emailDeliveries.id, delivery.id));
    } catch {
      await this.db
        .update(emailDeliveries)
        .set({
          status: 'FAILED',
          attempts: 1,
          lastError: 'SMTP send failed',
        })
        .where(eq(emailDeliveries.id, delivery.id));
      throw new BadRequestException('Email delivery failed');
    }
    return this.getDelivery(organizationId, delivery.id);
  }

  provider() {
    return redactedProvider(resolveEmailProvider());
  }

  async verifyConnection(transport?: nodemailer.Transporter) {
    return verifySmtpConnection(
      resolveEmailProvider(),
      transport ? () => transport.verify() : undefined,
    );
  }

  listDeliveries(organizationId: string) {
    return this.db
      .select()
      .from(emailDeliveries)
      .where(eq(emailDeliveries.organizationId, organizationId))
      .orderBy(desc(emailDeliveries.createdAt));
  }

  async getDelivery(organizationId: string, id: string) {
    const [delivery] = await this.db
      .select()
      .from(emailDeliveries)
      .where(and(eq(emailDeliveries.id, id), eq(emailDeliveries.organizationId, organizationId)))
      .limit(1);
    if (!delivery) throw new NotFoundException('Email delivery not found');
    return delivery;
  }
}