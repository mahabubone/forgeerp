import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs } from '../../db/schema';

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
