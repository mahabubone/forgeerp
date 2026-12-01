import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  bankReconciliationLines,
  bankReconciliations,
  cashBankAccounts,
  journals,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { reconciliationDifference } from './cash-flow-math';
import {
  AddReconciliationLineDto,
  CreateReconciliationDto,
  ImportStatementDto,
  MatchReconciliationLineDto,
} from './reconciliation-dto';
import { parseStatementCsv, statementLineKey } from './statement-import';

@Injectable()
export class ReconciliationService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, cashBankAccountId?: string) {
    return this.db
      .select()
      .from(bankReconciliations)
      .where(
        cashBankAccountId
          ? and(
              eq(bankReconciliations.organizationId, organizationId),
              eq(bankReconciliations.cashBankAccountId, cashBankAccountId),
            )
          : eq(bankReconciliations.organizationId, organizationId),
      );
  }

  async get(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(bankReconciliations)
      .where(and(eq(bankReconciliations.id, id), eq(bankReconciliations.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Reconciliation not found');
    const lines = await this.db
      .select()
      .from(bankReconciliationLines)
      .where(eq(bankReconciliationLines.reconciliationId, id));
    return { ...record, lines };
  }

  async create(organizationId: string, dto: CreateReconciliationDto, actor: RequestUser) {
    const [account] = await this.db
      .select()
      .from(cashBankAccounts)
      .where(
        and(
          eq(cashBankAccounts.id, dto.cashBankAccountId),
          eq(cashBankAccounts.organizationId, organizationId),
        ),
      )
      .limit(1);
    if (!account) throw new NotFoundException('Cash/bank account not found');

    const opening = dto.openingBalance ?? '0';
    const difference = reconciliationDifference(dto.statementBalance, opening, []);
    const [created] = await this.db
      .insert(bankReconciliations)
      .values({
        organizationId,
        branchId: actor.branchId,
        cashBankAccountId: account.id,
        openingBalance: opening,
        statementBalance: dto.statementBalance,
        difference,
        status: difference === '0.000000' ? 'RECONCILED' : 'OPEN',
      })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'reconciliation.created',
      entityType: 'bank_reconciliation',
      entityId: created.id,
      summary: `Created reconciliation for account ${account.code}`,
    });
    return created;
  }

  async addLine(organizationId: string, id: string, dto: AddReconciliationLineDto, _actor: RequestUser) {
    const [record] = await this.db
      .select()
      .from(bankReconciliations)
      .where(and(eq(bankReconciliations.id, id), eq(bankReconciliations.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Reconciliation not found');
    if (record.status === 'RECONCILED') throw new BadRequestException('Reconciled records cannot be changed');

    await this.db.insert(bankReconciliationLines).values({
      reconciliationId: id,
      lineDate: new Date(dto.lineDate),
      description: dto.description.trim(),
      amount: dto.amount,
    });
    await this.recompute(organizationId, id);
    return this.get(organizationId, id);
  }

  async match(
    organizationId: string,
    id: string,
    lineId: string,
    dto: MatchReconciliationLineDto,
    _actor: RequestUser,
  ) {
    const [record] = await this.db
      .select()
      .from(bankReconciliations)
      .where(and(eq(bankReconciliations.id, id), eq(bankReconciliations.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Reconciliation not found');
    if (record.status === 'RECONCILED') throw new BadRequestException('Reconciled records cannot be changed');

    const [journal] = await this.db
      .select({ id: journals.id })
      .from(journals)
      .where(
        and(
          eq(journals.id, dto.journalId),
          eq(journals.organizationId, organizationId),
          eq(journals.status, 'POSTED'),
        ),
      )
      .limit(1);
    if (!journal) throw new BadRequestException('Posted journal not found');

    const [line] = await this.db
      .select()
      .from(bankReconciliationLines)
      .where(
        and(
          eq(bankReconciliationLines.id, lineId),
          eq(bankReconciliationLines.reconciliationId, id),
        ),
      )
      .limit(1);
    if (!line) throw new NotFoundException('Reconciliation line not found');

    await this.db
      .update(bankReconciliationLines)
      .set({ journalId: journal.id })
      .where(eq(bankReconciliationLines.id, lineId));
    await this.recompute(organizationId, id);
    return this.get(organizationId, id);
  }

  async importLines(organizationId: string, id: string, dto: ImportStatementDto, _actor: RequestUser) {
    const [record] = await this.db
      .select()
      .from(bankReconciliations)
      .where(and(eq(bankReconciliations.id, id), eq(bankReconciliations.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Reconciliation not found');
    if (record.status === 'RECONCILED') throw new BadRequestException('Reconciled records cannot be changed');

    const parsed = parseStatementCsv(dto.text);
    const existing = await this.db
      .select({
        lineDate: bankReconciliationLines.lineDate,
        description: bankReconciliationLines.description,
        amount: bankReconciliationLines.amount,
      })
      .from(bankReconciliationLines)
      .where(eq(bankReconciliationLines.reconciliationId, id));
    const seen = new Set(
      existing.map((line) =>
        statementLineKey({
          lineDate: new Date(line.lineDate).toISOString().slice(0, 10),
          description: line.description,
          amount: line.amount,
        }),
      ),
    );

    let imported = 0;
    let skipped = 0;
    for (const row of parsed.rows) {
      const key = statementLineKey(row);
      if (seen.has(key)) {
        skipped += 1;
        continue;
      }
      await this.db.insert(bankReconciliationLines).values({
        reconciliationId: id,
        lineDate: new Date(row.lineDate),
        description: row.description,
        amount: row.amount,
      });
      seen.add(key);
      imported += 1;
    }
    await this.recompute(organizationId, id);
    return {
      imported,
      skipped,
      errors: parsed.errors,
      reconciliation: await this.get(organizationId, id),
    };
  }

  private async recompute(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(bankReconciliations)
      .where(and(eq(bankReconciliations.id, id), eq(bankReconciliations.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Reconciliation not found');
    const lines = await this.db
      .select({ amount: bankReconciliationLines.amount, journalId: bankReconciliationLines.journalId })
      .from(bankReconciliationLines)
      .where(eq(bankReconciliationLines.reconciliationId, id));
    const matched = lines.filter((line) => line.journalId).map((line) => line.amount);
    const difference = reconciliationDifference(record.statementBalance, record.openingBalance, matched);
    await this.db
      .update(bankReconciliations)
      .set({
        difference,
        status: difference === '0.000000' ? 'RECONCILED' : 'OPEN',
        updatedAt: new Date(),
      })
      .where(eq(bankReconciliations.id, id));
  }
}