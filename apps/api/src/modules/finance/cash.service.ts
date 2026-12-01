import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, cashBankAccounts } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { JournalsService } from './journals.service';
import { financeAccountMap } from './account-map';
import { isZeroDecimal } from './finance-math';
import { CreateCashBankAccountDto, UpdateCashBankAccountDto } from './cash-dto';

@Injectable()
export class CashService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(cashBankAccounts).where(eq(cashBankAccounts.organizationId, organizationId));
  }

  async get(organizationId: string, id: string) {
    const [account] = await this.db.select().from(cashBankAccounts).where(and(eq(cashBankAccounts.id, id), eq(cashBankAccounts.organizationId, organizationId))).limit(1);
    if (!account) throw new NotFoundException('Cash/bank account not found');
    return account;
  }

  create(organizationId: string, dto: CreateCashBankAccountDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const opening = dto.openingBalance ?? '0';
      const [account] = await tx.insert(cashBankAccounts).values({
        organizationId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(),
        accountType: dto.accountType, currency: dto.currency ?? 'BDT', openingBalance: opening,
      }).returning();

      if (!isZeroDecimal(opening)) {
        const accountMap = await financeAccountMap(tx, organizationId);
        if (!accountMap.cash || !(accountMap.equity ?? accountMap.expense)) {
          throw new BadRequestException('Cash and equity accounts must be configured');
        }
        const journal = await this.journals.createInTx(tx, organizationId, {
          postingDate: new Date().toISOString().slice(0, 10),
          description: `Opening balance ${account.code}`,
          sourceType: 'cash_bank_account',
          sourceId: account.id,
          lines: [
            { accountId: accountMap.cash, debit: opening, credit: '0' },
            { accountId: (accountMap.equity ?? accountMap.expense)!, debit: '0', credit: opening },
          ],
        }, actor);
        await this.journals.postInTx(tx, organizationId, journal.id, actor);
      }

      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'cash_bank_account.created', entityType: 'cash_bank_account', entityId: account.id, summary: `Created account ${account.code}` });
      return account;
    }).catch((error) => {
      if (isUniqueViolation(error)) throw new ConflictException('Account code already in use');
      throw error;
    });
  }

  async update(organizationId: string, id: string, dto: UpdateCashBankAccountDto, _actor: RequestUser) {
    const [existing] = await this.db.select().from(cashBankAccounts).where(and(eq(cashBankAccounts.id, id), eq(cashBankAccounts.organizationId, organizationId))).limit(1);
    if (!existing) throw new NotFoundException('Cash/bank account not found');
    const [updated] = await this.db.update(cashBankAccounts).set({ ...(dto.name !== undefined ? { name: dto.name.trim() } : {}), ...(dto.status !== undefined ? { status: dto.status } : {}), updatedAt: new Date() }).where(eq(cashBankAccounts.id, id)).returning();
    return updated;
  }
}