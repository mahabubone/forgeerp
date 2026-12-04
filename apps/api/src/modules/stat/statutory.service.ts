import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, lt } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accounts, auditLogs, journalLines, journals, statutoryFilings } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { netTaxAmount, type TaxLine } from './statutory-math';
import { canReview, evidenceMatches } from './review-math';
import { GenerateFilingDto, ReviewFilingDto } from './stat-dto';

const ACCOUNT_CODES: Record<string, string> = { vat: 'TAX', tds: 'TDS' };
const DRAFT_REVIEWER = 'Pending legal/tax review';
const DRAFT_NOTE = 'Draft summary only — no statutory compliance claim';

interface EvidenceLine extends TaxLine {
  journalId: string;
  postingDate: string;
  accountCode: string;
}

@Injectable()
export class StatutoryService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(statutoryFilings).where(eq(statutoryFilings.organizationId, organizationId));
  }

  private async find(organizationId: string, id: string) {
    const [filing] = await this.db
      .select()
      .from(statutoryFilings)
      .where(and(eq(statutoryFilings.organizationId, organizationId), eq(statutoryFilings.id, id)))
      .limit(1);
    if (!filing) throw new NotFoundException('Statutory draft not found');
    return filing;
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
      .select({ id: journals.id, postingDate: journals.postingDate })
      .from(journals)
      .where(
        and(
          eq(journals.organizationId, organizationId),
          eq(journals.status, 'POSTED'),
          gte(journals.postingDate, from),
          lt(journals.postingDate, to),
        ),
      );
    const dates = new Map(periodJournals.map((row) => [row.id, row.postingDate.toISOString()]));
    const lines = dates.size
      ? (await this.db
          .select({ journalId: journalLines.journalId, accountId: journalLines.accountId, debit: journalLines.debit, credit: journalLines.credit })
          .from(journalLines)).filter((line) => dates.has(line.journalId) && line.accountId === account.id)
      : [];
    const evidence: EvidenceLine[] = lines.map((line) => ({
      journalId: line.journalId,
      postingDate: dates.get(line.journalId) ?? '',
      accountCode,
      debit: line.debit,
      credit: line.credit,
    }));
    const total = netTaxAmount(evidence);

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
    if (existing?.status === 'REVIEWED') {
      throw new BadRequestException('Reviewed drafts are immutable; request a reset before regenerating');
    }

    const summary = {
      total,
      currency: 'BDT',
      accountCode,
      period: dto.period,
      reviewer: DRAFT_REVIEWER,
      note: DRAFT_NOTE,
      generatedBy: actor.userId,
      evidence,
    };

    if (existing) {
      const [updated] = await this.db
        .update(statutoryFilings)
        .set({ summary, updatedAt: new Date() })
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
        summary,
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

  async review(organizationId: string, id: string, dto: ReviewFilingDto, actor: RequestUser) {
    const filing = await this.find(organizationId, id);
    const generatedBy = typeof filing.summary.generatedBy === 'string' ? filing.summary.generatedBy : undefined;
    if (!canReview(filing.status, dto.decision, generatedBy, actor.userId)) {
      throw new BadRequestException('Only a different user can review a draft, and reviewed drafts are immutable');
    }
    const approved = dto.decision === 'REVIEWED';
    const [updated] = await this.db
      .update(statutoryFilings)
      .set({
        status: dto.decision,
        summary: {
          ...filing.summary,
          reviewer: approved ? actor.userId : DRAFT_REVIEWER,
          reviewNote: dto.note ?? '',
          reviewedAt: approved ? new Date().toISOString() : null,
        },
        updatedAt: new Date(),
      })
      .where(eq(statutoryFilings.id, filing.id))
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: approved ? 'statutory_draft.reviewed' : 'statutory_draft.returned',
      entityType: 'statutory_filing',
      entityId: filing.id,
      summary: `${approved ? 'Reviewed' : 'Returned'} ${filing.type} draft for ${filing.period}`,
    });
    return updated;
  }

  async evidence(organizationId: string, id: string) {
    const filing = await this.find(organizationId, id);
    const lines = (filing.summary.evidence ?? []) as EvidenceLine[];
    return {
      id: filing.id,
      type: filing.type,
      period: filing.period,
      status: filing.status,
      total: filing.summary.total,
      currency: filing.summary.currency,
      note: filing.summary.note,
      lines,
      reconciles: evidenceMatches(lines, String(filing.summary.total)),
    };
  }

  async exportCsv(organizationId: string, id: string) {
    const report = await this.evidence(organizationId, id);
    const rows = report.lines.map((line) =>
      [line.journalId, line.postingDate, line.debit, line.credit]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(','),
    );
    return [
      '# DRAFT WORKING PAPER — NOT A STATUTORY RETURN',
      `# ${report.type} ${report.period} — ${report.currency} — status ${report.status}`,
      'journal_id,posting_date,debit,credit',
      ...rows,
      '',
    ].join('\n');
  }
}
