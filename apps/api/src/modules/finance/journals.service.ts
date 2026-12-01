import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  accountingPeriods,
  accounts,
  auditLogs,
  journalLines,
  journals,
} from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { nextDocumentNumber, type Transaction } from '../procurement/numbering';
import { isZeroDecimal, journalIsBalanced, reversalLines } from './finance-math';
import { insertNotificationTx } from '../reporting/notifications.service';
import { AuditService } from '../access/audit.service';
import { CreateJournalDto, ReverseDto } from './dto';

export interface JournalFilters {
  status?: string;
  sourceType?: string;
  fromDate?: string;
  toDate?: string;
}

@Injectable()
export class JournalsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, filters: JournalFilters = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(journals.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(journals.status, filters.status));
    if (filters.sourceType) conditions.push(eq(journals.sourceType, filters.sourceType));
    if (filters.fromDate) conditions.push(gte(journals.postingDate, new Date(filters.fromDate)));
    if (filters.toDate) conditions.push(lte(journals.postingDate, new Date(filters.toDate)));
        if (scopeBranchId) conditions.push(eq(journals.branchId, scopeBranchId));
return this.db.select().from(journals).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [journal] = await this.db
      .select()
      .from(journals)
      .where(and(eq(journals.id, id), eq(journals.organizationId, organizationId)))
      .limit(1);
    if (!journal) throw new NotFoundException('Journal not found');
    const lines = await this.db
      .select()
      .from(journalLines)
      .where(eq(journalLines.journalId, id));
    return { ...journal, lines };
  }

  create(organizationId: string, dto: CreateJournalDto, actor: RequestUser) {
    return this.db.transaction((tx) => this.createInTx(tx, organizationId, dto, actor));
  }

  async createInTx(
    tx: Transaction,
    organizationId: string,
    dto: CreateJournalDto,
    actor: RequestUser,
  ) {
    for (const line of dto.lines) {
      if ((!isZeroDecimal(line.debit) && !isZeroDecimal(line.credit)) || (isZeroDecimal(line.debit) && isZeroDecimal(line.credit))) {
        throw new BadRequestException('Each line must have either a debit or a credit');
      }
      const [account] = await tx
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, line.accountId), eq(accounts.organizationId, organizationId)))
        .limit(1);
      if (!account || account.status !== 'active') {
        throw new BadRequestException('Account does not exist or is inactive');
      }
    }

    const number = await nextDocumentNumber(tx, organizationId, 'journal', 'JE');
    try {
      const [journal] = await tx
        .insert(journals)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          postingDate: new Date(dto.postingDate),
          description: dto.description?.trim() ?? null,
          sourceType: dto.sourceType ?? null,
          sourceId: dto.sourceId ?? null,
          createdBy: actor.userId,
        })
        .returning();
      for (const line of dto.lines) {
        await tx.insert(journalLines).values({
          journalId: journal.id,
          accountId: line.accountId,
          debit: line.debit,
          credit: line.credit,
          memo: line.memo?.trim() ?? null,
        });
      }
      return journal;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Source document already has a journal');
      }
      throw error;
    }
  }

  async update(
    organizationId: string,
    id: string,
    dto: Partial<CreateJournalDto>,
    _actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [journal] = await tx
        .select()
        .from(journals)
        .where(and(eq(journals.id, id), eq(journals.organizationId, organizationId)))
        .for('update');
      if (!journal) throw new NotFoundException('Journal not found');
      if (journal.status !== 'DRAFT') throw new BadRequestException('Only draft journals can be edited');
      if (dto.lines) {
        await tx.delete(journalLines).where(eq(journalLines.journalId, id));
        for (const line of dto.lines) {
          await tx.insert(journalLines).values({
            journalId: id,
            accountId: line.accountId,
            debit: line.debit,
            credit: line.credit,
            memo: line.memo?.trim() ?? null,
          });
        }
      }
      const [updated] = await tx
        .update(journals)
        .set({
          ...(dto.postingDate !== undefined ? { postingDate: new Date(dto.postingDate) } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(journals.id, id))
        .returning();
      return updated;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction((tx) => this.postInTx(tx, organizationId, id, actor));
  }

  async postInTx(tx: Transaction, organizationId: string, id: string, actor: RequestUser) {
    const [journal] = await tx
      .select()
      .from(journals)
      .where(and(eq(journals.id, id), eq(journals.organizationId, organizationId)))
      .for('update');
    if (!journal) throw new NotFoundException('Journal not found');
    if (journal.status === 'POSTED') return journal;
    if (journal.status !== 'DRAFT') throw new BadRequestException('Only draft journals can be posted');

    const lines = await tx.select().from(journalLines).where(eq(journalLines.journalId, id));
    if (lines.length === 0) throw new BadRequestException('Journal has no lines');
    if (!journalIsBalanced(lines)) throw new BadRequestException('Journal lines must balance');

    if (journal.sourceType && journal.sourceId) {
      const [existing] = await tx
        .select()
        .from(journals)
        .where(
          and(
            eq(journals.organizationId, organizationId),
            eq(journals.sourceType, journal.sourceType),
            eq(journals.sourceId, journal.sourceId),
            eq(journals.status, 'POSTED'),
          ),
        )
        .limit(1);
      if (existing && existing.id !== id) return existing;
    }

    const [period] = await tx
      .select()
      .from(accountingPeriods)
      .where(
        and(
          eq(accountingPeriods.organizationId, organizationId),
          lte(accountingPeriods.startDate, journal.postingDate),
          gte(accountingPeriods.endDate, journal.postingDate),
        ),
      )
      .limit(1);
    if (!period || period.status !== 'OPEN') {
      throw new BadRequestException('Posting requires an open accounting period');
    }

    const [posted] = await tx
      .update(journals)
      .set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() })
      .where(eq(journals.id, id))
      .returning();
    await tx.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'journal.posted',
      entityType: 'journal',
      entityId: id,
      summary: `Posted journal ${journal.number}`,
    });
    return posted;
  }

  reverse(organizationId: string, id: string, dto: ReverseDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const original = await this.getInTx(tx, organizationId, id);
      if (original.status !== 'POSTED') throw new BadRequestException('Only a posted journal can be reversed');
      const [prior] = await tx
        .select({ id: journals.id })
        .from(journals)
        .where(and(eq(journals.reversalOfId, id), eq(journals.organizationId, organizationId)))
        .limit(1);
      if (prior) throw new BadRequestException('Journal has already been reversed');

      const reversal = await this.createInTx(
        tx,
        organizationId,
        {
          postingDate: new Date().toISOString().slice(0, 10),
          description: `Reversal: ${dto.reason}`,
          sourceType: 'reversal',
          sourceId: original.id,
          lines: reversalLines(original.lines).map((line) => ({
            accountId: line.accountId,
            debit: line.debit,
            credit: line.credit,
            memo: line.memo ?? undefined,
          })),
        },
        actor,
      );
      await tx
        .update(journals)
        .set({ reversalOfId: original.id, updatedAt: new Date() })
        .where(eq(journals.id, reversal.id));
      await this.postInTx(tx, organizationId, reversal.id, actor);
      if (actor.userId) {
        await insertNotificationTx(tx, organizationId, actor.userId, {
          type: 'document_reversed',
          title: 'Journal reversed',
          message: `${original.number} was reversed`,
          entityType: 'journal',
          entityId: original.id,
        });
      }
      return this.getInTx(tx, organizationId, reversal.id);
    });
  }

  private async getInTx(tx: Transaction, organizationId: string, id: string) {
    const [journal] = await tx
      .select()
      .from(journals)
      .where(and(eq(journals.id, id), eq(journals.organizationId, organizationId)))
      .limit(1);
    if (!journal) throw new NotFoundException('Journal not found');
    const lines = await tx.select().from(journalLines).where(eq(journalLines.journalId, id));
    return { ...journal, lines };
  }
}
