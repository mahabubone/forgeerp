import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lt } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accounts, auditLogs, journalLines, journals, statutoryFilings } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { netTaxAmount } from './statutory-math';
import { GenerateFilingDto } from './stat-dto';

const ACCOUNT_CODES: Record<string, string> = { vat: 'TAX', tds: 'TDS' };

@Injectable()
export class StatutoryService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(statutoryFilings).where(eq(statutoryFilings.organizationId, organizationId));
  }

  async generateDraft(organizationId: string, dto: GenerateFilingDto, actor: RequestUser) {
    const accountCode = ACCOUNT_CODES[dto.type];
    const [account] = await this.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.organizationId, organizationId), eq(accounts.code, accountCode)))
      .limit(1);
    if (!account) throw new BadRequestException(`${accountCode} account is not configured; this is a draft summary only`);

    const [year, month] = dto.period.split('-').map(Number);
    if (!year || !month || month < 1 || month > 12) {
      throw new BadRequestException('Period must be YYYY-MM');
    }
    const from = new Date(Date.UTC(year, month - 1, 1));
    const to = new Date(Date.UTC(year, month, 1));

    const periodJournals = await this.db
      .select({ id: journals.id })
      .from(journals)
      .where(
        and(
          eq(journals.organizationId, organizationId),
          eq(journals.status, 'POSTED'),
          gte(journals.postingDate, from),
          lt(journals.postingDate, to),
        ),
      );
    const journalIds = new Set(periodJournals.map((row) => row.id));
    const lines = journalIds.size
      ? (await this.db
          .select({ journalId: journalLines.journalId, accountId: journalLines.accountId, debit: journalLines.debit, credit: journalLines.credit })
          .from(journalLines)).filter((line) => journalIds.has(line.journalId) && line.accountId === account.id)
      : [];
    const total = netTaxAmount(lines);

    const [existing] = await this.db
      .select()
      .from(statutoryFilings)
      .where(
        and(
          eq(statutoryFilings.organizationId, organizationId),
          eq(statutoryFilings.type, dto.type),
          eq(statutoryFilings.period, dto.period),
        ),
      )
      .limit(1);

    if (existing) {
      const [updated] = await this.db
        .update(statutoryFilings)
        .set({
          summary: {
            total,
            currency: 'BDT',
            accountCode,
            period: dto.period,
            reviewer: 'Pending legal/tax review',
            note: 'Draft summary only — no statutory compliance claim',
          },
          updatedAt: new Date(),
        })
        .where(eq(statutoryFilings.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await this.db
      .insert(statutoryFilings)
      .values({
        organizationId,
        type: dto.type,
        period: dto.period,
        status: 'DRAFT',
        summary: {
          total,
          currency: 'BDT',
          accountCode,
          period: dto.period,
          reviewer: 'Pending legal/tax review',
          note: 'Draft summary only — no statutory compliance claim',
        },
      })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'statutory_draft.generated',
      entityType: 'statutory_filing',
      entityId: created.id,
      summary: `Generated ${dto.type} draft for ${dto.period}`,
    });
    return created;
  }
}