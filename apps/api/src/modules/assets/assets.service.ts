import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, like } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { accounts, auditLogs, fixedAssets, journalLines, journals } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { JournalsService } from '../finance/journals.service';
import { financeAccountMap } from '../finance/account-map';
import { cappedDepreciation, monthlyDepreciation } from './assets-math';
import { CreateAssetDto } from './assets-dto';

@Injectable()
export class AssetsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(fixedAssets).where(eq(fixedAssets.organizationId, organizationId));
  }

  async create(organizationId: string, dto: CreateAssetDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(fixedAssets)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          category: dto.category?.trim() ?? null,
          cost: dto.cost,
          acquisitionDate: new Date(dto.acquisitionDate),
          usefulLifeMonths: dto.usefulLifeMonths,
        })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'asset.created',
        entityType: 'fixed_asset',
        entityId: created.id,
        summary: `Created asset ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Asset code already in use');
      throw error;
    }
  }

  async postDepreciation(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [asset] = await tx
        .select()
        .from(fixedAssets)
        .where(and(eq(fixedAssets.id, id), eq(fixedAssets.organizationId, organizationId)))
        .for('update');
      if (!asset) throw new NotFoundException('Asset not found');
      if (asset.status !== 'active') throw new BadRequestException('Asset is not active');

      const posted = await tx
        .select({ id: journals.id })
        .from(journals)
        .where(
          and(
            eq(journals.organizationId, organizationId),
            like(journals.sourceType, 'fixed_asset_dep:%'),
            eq(journals.sourceId, id),
            eq(journals.status, 'POSTED'),
          ),
        );
      const journalIds = new Set(posted.map((row) => row.id));
      let accumulated = 0n;
      if (journalIds.size > 0) {
        const lines = await tx
          .select({ journalId: journalLines.journalId, debit: journalLines.debit })
          .from(journalLines);
        for (const line of lines) {
          if (journalIds.has(line.journalId)) {
            accumulated += BigInt(line.debit.replace('.', ''));
          }
        }
      }
      const accumulatedValue = `${accumulated / 1000000n}.${(accumulated % 1000000n).toString().padStart(6, '0')}`;
      const monthly = monthlyDepreciation(asset.cost, asset.usefulLifeMonths);
      const charge = cappedDepreciation(asset.cost, accumulatedValue, monthly);
      if (BigInt(charge.replace('.', '')) <= 0n) {
        throw new BadRequestException('Asset is fully depreciated');
      }

      const accountMap = await financeAccountMap(tx, organizationId);
      const [accumulatedAccount] = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.organizationId, organizationId), eq(accounts.code, 'AD')))
        .limit(1);
      if (!accountMap.expense || !accumulatedAccount) {
        throw new BadRequestException('Expense and accumulated depreciation (AD) accounts must be configured');
      }

      const postingDate = new Date().toISOString().slice(0, 10);
      const journal = await this.journals.createInTx(tx, organizationId, {
        postingDate,
        description: `Depreciation ${asset.code}`,
        sourceType: `fixed_asset_dep:${postingDate.slice(0, 7)}`,
        sourceId: asset.id,
        lines: [
          { accountId: accountMap.expense, debit: charge, credit: '0' },
          { accountId: accumulatedAccount.id, debit: '0', credit: charge },
        ],
      }, actor);
      await this.journals.postInTx(tx, organizationId, journal.id, actor);

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'asset.depreciated',
        entityType: 'fixed_asset',
        entityId: id,
        summary: `Depreciated ${asset.code} by ${charge}`,
      });
      return { assetId: id, charge, journalId: journal.id };
    });
  }
}