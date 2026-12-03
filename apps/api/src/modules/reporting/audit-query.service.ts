import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { csvRow } from './reporting-math';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, auditRetentionPolicies } from '../../db/schema';

export interface AuditFilters {
  action?: string;
  actorId?: string;
  entityType?: string;
  fromDate?: string;
  toDate?: string;
}

@Injectable()
export class AuditQueryService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async entityActivity(organizationId: string, entityType: string, entityId: string) {
    return this.db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.organizationId, organizationId),
          eq(auditLogs.entityType, entityType),
          eq(auditLogs.entityId, entityId),
        ),
      );
  }

  async policy(organizationId: string) {
    const [policy] = await this.db
      .select()
      .from(auditRetentionPolicies)
      .where(eq(auditRetentionPolicies.organizationId, organizationId))
      .limit(1);
    return policy ?? { organizationId, retentionDays: 365, archivedBefore: null };
  }

  async savePolicy(organizationId: string, retentionDays: number) {
    if (retentionDays < 30) throw new Error('Retention must be at least 30 days');
    const [policy] = await this.db
      .insert(auditRetentionPolicies)
      .values({ organizationId, retentionDays })
      .onConflictDoUpdate({
        target: auditRetentionPolicies.organizationId,
        set: { retentionDays, updatedAt: new Date() },
      })
      .returning();
    return policy;
  }

  async archiveExpired(organizationId: string, now = new Date()) {
    const policy = await this.policy(organizationId);
    const cutoff = new Date(now.getTime() - policy.retentionDays * 24 * 60 * 60 * 1000);
    await this.db
      .update(auditRetentionPolicies)
      .set({ archivedBefore: cutoff, updatedAt: now })
      .where(eq(auditRetentionPolicies.organizationId, organizationId));
    return cutoff;
  }

  async exportCsv(organizationId: string, filters: AuditFilters = {}) {
    const rows = await this.list(organizationId, filters);
    const lines = [csvRow(['When', 'Actor', 'Action', 'Entity', 'Summary'])];
    for (const row of rows) {
      lines.push(csvRow([
        row.createdAt.toISOString(),
        row.actorId ?? '',
        row.action,
        `${row.entityType}:${row.entityId ?? ''}`,
        row.summary ?? '',
      ]));
    }
    return lines.join('\n');
  }

  async list(organizationId: string, filters: AuditFilters = {}) {
    const conditions = [eq(auditLogs.organizationId, organizationId)];
    if (filters.action) conditions.push(eq(auditLogs.action, filters.action));
    if (filters.actorId) conditions.push(eq(auditLogs.actorId, filters.actorId));
    if (filters.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType));
    if (filters.fromDate) conditions.push(gte(auditLogs.createdAt, new Date(filters.fromDate)));
    if (filters.toDate) conditions.push(lte(auditLogs.createdAt, new Date(filters.toDate)));
    return this.db.select().from(auditLogs).where(and(...conditions));
  }
}
