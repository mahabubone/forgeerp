import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accountingPeriods, accounts, auditLogs } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateAccountDto, CreatePeriodDto } from './dto';

@Injectable()
export class AccountsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, filters: { accountType?: string; status?: string } = {}) {
    const conditions = [eq(accounts.organizationId, organizationId)];
    if (filters.accountType) conditions.push(eq(accounts.accountType, filters.accountType));
    if (filters.status) conditions.push(eq(accounts.status, filters.status));
    return this.db.select().from(accounts).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, id), eq(accounts.organizationId, organizationId)))
      .limit(1);
    if (!account) throw new NotFoundException('Account not found');
    return account;
  }

  async create(organizationId: string, dto: CreateAccountDto, actor: RequestUser) {
    if (dto.parentId) {
      const [parent] = await this.db
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, dto.parentId), eq(accounts.organizationId, organizationId)))
        .limit(1);
      if (!parent || parent.status !== 'active' || parent.accountType !== dto.accountType) {
        throw new BadRequestException('Parent account must be active and of the same type');
      }
    }
    try {
      const [created] = await this.db
        .insert(accounts)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          accountType: dto.accountType,
          parentId: dto.parentId ?? null,
          cashBank: dto.cashBank ?? false,
        })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'account.created',
        entityType: 'account',
        entityId: created.id,
        summary: `Created account ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Account code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: Partial<CreateAccountDto> & { status?: string }, actor: RequestUser) {
    const existing = await this.get(organizationId, id);
    const [updated] = await this.db
      .update(accounts)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(accounts.id, id), eq(accounts.organizationId, organizationId)))
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'account.updated',
      entityType: 'account',
      entityId: id,
      summary: `Updated account ${existing.code}`,
    });
    return updated;
  }

  async createPeriod(organizationId: string, dto: CreatePeriodDto, actor: RequestUser) {
    if (new Date(dto.startDate) >= new Date(dto.endDate)) {
      throw new BadRequestException('Period start must be before end');
    }
    try {
      const [created] = await this.db
        .insert(accountingPeriods)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
        })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'accounting_period.created',
        entityType: 'accounting_period',
        entityId: created.id,
        summary: `Created period ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Period code already in use');
      throw error;
    }
  }

  listPeriods(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(accountingPeriods)
      .where(
        status
          ? and(eq(accountingPeriods.organizationId, organizationId), eq(accountingPeriods.status, status))
          : eq(accountingPeriods.organizationId, organizationId),
      );
  }

  async setPeriodStatus(
    organizationId: string,
    id: string,
    status: 'OPEN' | 'CLOSED',
    actor: RequestUser,
  ) {
    const [period] = await this.db
      .select()
      .from(accountingPeriods)
      .where(and(eq(accountingPeriods.id, id), eq(accountingPeriods.organizationId, organizationId)))
      .limit(1);
    if (!period) throw new NotFoundException('Accounting period not found');
    const [updated] = await this.db
      .update(accountingPeriods)
      .set({ status, updatedAt: new Date() })
      .where(eq(accountingPeriods.id, id))
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: `accounting_period.${status.toLowerCase()}`,
      entityType: 'accounting_period',
      entityId: id,
      summary: `Period ${period.code} set to ${status}`,
    });
    return updated;
  }
}
