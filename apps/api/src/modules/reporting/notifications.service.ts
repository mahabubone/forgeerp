import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { notifications } from '../../db/schema';
import type { Transaction } from '../procurement/numbering';

export interface NotificationInput {
  type: string;
  title: string;
  message: string;
  entityType: string;
  entityId?: string;
  dedupeKey?: string;
}

@Injectable()
export class NotificationsService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(organizationId: string, userId: string, input: NotificationInput) {
    const dedupeKey = input.dedupeKey ?? `${input.type}:${input.entityType}:${input.entityId ?? ''}`;
    const [existing] = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.organizationId, organizationId),
          eq(notifications.userId, userId),
          eq(notifications.dedupeKey, dedupeKey),
        ),
      )
      .limit(1);
    if (existing) return existing;

    const [created] = await this.db
      .insert(notifications)
      .values({
        organizationId,
        userId,
        type: input.type,
        title: input.title,
        message: input.message,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        dedupeKey,
      })
      .returning();
    return created;
  }

  async list(userId: string, unreadOnly = false) {
    return this.db
      .select()
      .from(notifications)
      .where(
        unreadOnly
          ? and(eq(notifications.userId, userId), isNull(notifications.readAt))
          : eq(notifications.userId, userId),
      )
      .orderBy(desc(notifications.createdAt));
  }

  async unreadCount(userId: string) {
    const rows = await this.db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return rows.length;
  }

  async markRead(userId: string, id: string) {
    const [notification] = await this.db
      .select()
      .from(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .limit(1);
    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.readAt) return notification;
    const [updated] = await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(eq(notifications.id, id))
      .returning();
    return updated;
  }

  async markAllRead(userId: string) {
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return { ok: true as const };
  }
}

export async function insertNotificationTx(
  tx: Transaction,
  organizationId: string,
  userId: string,
  input: NotificationInput,
) {
  const dedupeKey = input.dedupeKey ?? `${input.type}:${input.entityType}:${input.entityId ?? ''}`;
  const [existing] = await tx
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.organizationId, organizationId),
        eq(notifications.userId, userId),
        eq(notifications.dedupeKey, dedupeKey),
      ),
    )
    .limit(1);
  if (existing) return existing;
  const [created] = await tx
    .insert(notifications)
    .values({
      organizationId,
      userId,
      type: input.type,
      title: input.title,
      message: input.message,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      dedupeKey,
    })
    .returning();
  return created;
}
