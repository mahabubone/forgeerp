import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  accounts,
  auditLogs,
  consolidationGroupMembers,
  consolidationGroups,
  exchangeRates,
  organizations,
} from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { FinanceReportsService } from '../finance/reports.service';
import { convertToBase } from '../finance/money';
import { addQuantities } from '../inventory/inventory-math';
import { combineAccounts, type ConsolidationAccount } from './consolidation-math';
import { AddGroupMemberDto, CreateGroupDto } from './tre-dto';

@Injectable()
export class ConsolidationService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(FinanceReportsService) private readonly reports: FinanceReportsService,
  ) {}

  listGroups(organizationId: string) {
    return this.db.select().from(consolidationGroups).where(eq(consolidationGroups.organizationId, organizationId));
  }

  async getGroup(organizationId: string, id: string) {
    const [group] = await this.db
      .select()
      .from(consolidationGroups)
      .where(and(eq(consolidationGroups.id, id), eq(consolidationGroups.organizationId, organizationId)))
      .limit(1);
    if (!group) throw new NotFoundException('Consolidation group not found');
    return group;
  }

  async createGroup(organizationId: string, dto: CreateGroupDto, actor: RequestUser) {
    const [org] = await this.db
      .select({ baseCurrency: organizations.baseCurrency })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const groupCurrency = dto.groupCurrency?.trim().toUpperCase() || org?.baseCurrency || 'BDT';
    const [created] = await this.db
      .insert(consolidationGroups)
      .values({ organizationId, name: dto.name.trim(), groupCurrency })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'consolidation_group.created',
      entityType: 'consolidation_group',
      entityId: created.id,
      summary: `Created group ${created.name}`,
    });
    return created;
  }

  async addMember(organizationId: string, groupId: string, dto: AddGroupMemberDto, actor: RequestUser) {
    await this.getGroup(organizationId, groupId);
    const [child] = await this.db
      .select({ id: organizations.id, status: organizations.status })
      .from(organizations)
      .where(eq(organizations.id, dto.organizationId))
      .limit(1);
    if (!child || child.status !== 'active') throw new BadRequestException('Child organization is missing or inactive');
    if (child.id === organizationId) throw new BadRequestException('A group cannot contain its parent');
    try {
      const [member] = await this.db
        .insert(consolidationGroupMembers)
        .values({ groupId, organizationId: child.id })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'consolidation_group.member_added',
        entityType: 'consolidation_group',
        entityId: groupId,
        summary: `Added organization ${child.id} to group`,
      });
      return member;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Organization already in group');
      throw error;
    }
  }

  async consolidate(organizationId: string, groupId: string, fromDate: string, toDate: string) {
    const group = await this.getGroup(organizationId, groupId);
    const members = await this.db
      .select({ organizationId: consolidationGroupMembers.organizationId })
      .from(consolidationGroupMembers)
      .where(eq(consolidationGroupMembers.groupId, groupId));

    const combined: ConsolidationAccount[] = [];
    for (const member of members) {
      const [childOrg] = await this.db
        .select({ baseCurrency: organizations.baseCurrency })
        .from(organizations)
        .where(eq(organizations.id, member.organizationId))
        .limit(1);
      const childCurrency = childOrg?.baseCurrency ?? group.groupCurrency;
      let rate = '1';
      if (childCurrency !== group.groupCurrency) {
        const [exchangeRate] = await this.db
          .select()
          .from(exchangeRates)
          .where(
            and(
              eq(exchangeRates.organizationId, organizationId),
              eq(exchangeRates.fromCurrency, childCurrency),
              eq(exchangeRates.toCurrency, group.groupCurrency),
              eq(exchangeRates.status, 'active'),
            ),
          )
          .limit(1);
        if (!exchangeRate) {
          throw new BadRequestException(`Exchange rate ${childCurrency}->${group.groupCurrency} not configured`);
        }
        rate = exchangeRate.rate;
      }

      const trialBalance = await this.reports.trialBalance(member.organizationId, { fromDate, toDate });
      const childAccounts = await this.db
        .select({ id: accounts.id, code: accounts.code, name: accounts.name, accountType: accounts.accountType })
        .from(accounts)
        .where(eq(accounts.organizationId, member.organizationId));
      const accountMap = new Map(childAccounts.map((row) => [row.id, row]));

      for (const row of trialBalance.rows) {
        const account = accountMap.get(row.accountId);
        if (!account) continue;
        combined.push({
          code: account.code,
          name: account.name,
          accountType: account.accountType,
          debit: convertToBase(row.debit, rate),
          credit: convertToBase(row.credit, rate),
        });
      }
    }

    const rows = combineAccounts(combined);
    const totals = rows.reduce(
      (acc, row) => ({
        debit: addQuantities(acc.debit, row.debit),
        credit: addQuantities(acc.credit, row.credit),
      }),
      { debit: '0', credit: '0' },
    );
    return {
      groupId,
      groupCurrency: group.groupCurrency,
      fromDate,
      toDate,
      rows,
      totals,
    };
  }
}