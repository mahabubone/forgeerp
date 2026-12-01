import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, inArray, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  accounts,
  auditLogs,
  supplierBills,
  supplierPaymentAllocations,
  supplierPayments,
  suppliers,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { financeAccountMap, type FinanceTransaction } from './account-map';
import { resolveBaseAmount } from './currency';
import { allocatePayment } from './finance-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { AuditService } from '../access/audit.service';
import { JournalsService } from './journals.service';
import { CreateSupplierPaymentDto } from './dto';

@Injectable()
export class SupplierPaymentsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(supplierPayments)
      .where(
        status
          ? and(eq(supplierPayments.organizationId, organizationId), eq(supplierPayments.status, status))
          : eq(supplierPayments.organizationId, organizationId),
      );
  }

  async get(organizationId: string, id: string) {
    const [payment] = await this.db
      .select()
      .from(supplierPayments)
      .where(and(eq(supplierPayments.id, id), eq(supplierPayments.organizationId, organizationId)))
      .limit(1);
    if (!payment) throw new NotFoundException('Supplier payment not found');
    const allocations = await this.db
      .select()
      .from(supplierPaymentAllocations)
      .where(eq(supplierPaymentAllocations.paymentId, id));
    return { ...payment, allocations };
  }

  create(organizationId: string, dto: CreateSupplierPaymentDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, dto.supplierId), eq(suppliers.organizationId, organizationId)))
        .limit(1);
      if (!supplier || supplier.status !== 'active') {
        throw new BadRequestException('Supplier does not exist or is inactive');
      }
      const [cashAccount] = await tx
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, dto.cashAccountId), eq(accounts.organizationId, organizationId)))
        .limit(1);
      if (!cashAccount || cashAccount.status !== 'active') {
        throw new BadRequestException('Cash account does not exist or is inactive');
      }
      if (addQuantities(dto.amount, '0') === '0.000000') {
        throw new BadRequestException('Payment amount must be positive');
      }

      const bills = await tx
        .select()
        .from(supplierBills)
        .where(
          and(
            eq(supplierBills.organizationId, organizationId),
            eq(supplierBills.supplierId, dto.supplierId),
            eq(supplierBills.status, 'POSTED'),
          ),
        );
      const payments = await tx
        .select()
        .from(supplierPayments)
        .where(
          and(
            eq(supplierPayments.organizationId, organizationId),
            eq(supplierPayments.supplierId, dto.supplierId),
            eq(supplierPayments.status, 'POSTED'),
          ),
        );
      const paymentIds = payments.map((payment) => payment.id);
      const priorAllocations = paymentIds.length
        ? await tx
            .select()
            .from(supplierPaymentAllocations)
            .where(inArray(supplierPaymentAllocations.paymentId, paymentIds))
        : [];

      const outstanding = new Map<string, string>();
      for (const bill of bills) {
        const applied = priorAllocations
          .filter((allocation) => allocation.billId === bill.id)
          .reduce((sum, allocation) => addQuantities(sum, allocation.amount), '0');
        const remaining = subtractQuantities(bill.total, applied);
        if (remaining !== '0.000000' && !remaining.startsWith('-')) {
          outstanding.set(bill.id, remaining);
        }
      }

      let allocations: Array<{ billId: string; amount: string }> = [];
      let allocatedTotal = '0';
      if (dto.allocations) {
        for (const allocation of dto.allocations) {
          if (!outstanding.has(allocation.billId)) {
            throw new BadRequestException('Bill is not eligible for allocation');
          }
          if (subtractQuantities(outstanding.get(allocation.billId)!, allocation.amount).startsWith('-')) {
            throw new BadRequestException('Allocation exceeds the bill outstanding amount');
          }
          allocations.push({ billId: allocation.billId, amount: allocation.amount });
          allocatedTotal = addQuantities(allocatedTotal, allocation.amount);
        }
      } else {
        const result = allocatePayment(
          dto.amount,
          [...outstanding].map(([id, amount]) => ({ id, outstanding: amount })),
        );
        allocations = result.allocations.map((allocation) => ({
          billId: allocation.id,
          amount: allocation.amount,
        }));
        allocatedTotal = subtractQuantities(dto.amount, result.unallocated);
      }
      if (subtractQuantities(dto.amount, allocatedTotal).startsWith('-')) {
        throw new BadRequestException('Allocations exceed the payment amount');
      }

      const { currency, baseAmount, baseCurrency } = await resolveBaseAmount(tx, organizationId, dto.amount, dto.currency);
      if (currency !== baseCurrency && allocations.length > 0) {
        throw new BadRequestException('Foreign-currency payments must be unallocated');
      }

      const number = await nextDocumentNumber(tx, organizationId, 'supplier_payment', 'PAY');
      const [payment] = await tx
        .insert(supplierPayments)
        .values({
          organizationId,
          number,
          supplierId: dto.supplierId,
          paymentDate: new Date(dto.paymentDate),
          amount: dto.amount,
          currency,
          baseAmount,
          cashAccountId: dto.cashAccountId,
          unallocatedAmount: subtractQuantities(dto.amount, allocatedTotal),
        })
        .returning();
      for (const allocation of allocations) {
        await tx.insert(supplierPaymentAllocations).values({ paymentId: payment.id, ...allocation });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'supplier_payment.created',
        entityType: 'supplier_payment',
        entityId: payment.id,
        summary: `Created payment ${payment.number}`,
      });
      return payment;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const payment = await this.getInTx(tx, organizationId, id);
      if (payment.status === 'POSTED') return payment;
      if (payment.status !== 'DRAFT') throw new BadRequestException('Only a draft payment can be posted');
      const accountMap = await financeAccountMap(tx, organizationId);
      if (!accountMap.cash || !accountMap.ap) {
        throw new BadRequestException('Cash and AP accounts must be configured');
      }
      const journal = await this.journals.createInTx(
        tx,
        organizationId,
        {
          postingDate: new Date(payment.paymentDate).toISOString().slice(0, 10),
          description: `Supplier payment ${payment.number}`,
          sourceType: 'supplier_payment',
          sourceId: payment.id,
          lines: [
            { accountId: accountMap.ap, debit: payment.baseAmount, credit: '0' },
            { accountId: accountMap.cash, debit: '0', credit: payment.baseAmount },
          ],
        },
        actor,
      );
      await this.journals.postInTx(tx, organizationId, journal.id, actor);
      const [posted] = await tx
        .update(supplierPayments)
        .set({ status: 'POSTED', journalId: journal.id, updatedAt: new Date() })
        .where(eq(supplierPayments.id, id))
        .returning();
      return posted;
    });
  }

  async payable(organizationId: string, supplierId: string, asOf?: string) {
    const asOfDate = asOf ? new Date(asOf) : new Date();
    const bills = await this.db
      .select()
      .from(supplierBills)
      .where(
        and(
          eq(supplierBills.organizationId, organizationId),
          eq(supplierBills.supplierId, supplierId),
          eq(supplierBills.status, 'POSTED'),
          lte(supplierBills.billDate, asOfDate),
        ),
      );
    const payments = await this.db
      .select()
      .from(supplierPayments)
      .where(
        and(
          eq(supplierPayments.organizationId, organizationId),
          eq(supplierPayments.supplierId, supplierId),
          eq(supplierPayments.status, 'POSTED'),
          lte(supplierPayments.paymentDate, asOfDate),
        ),
      );
    const paymentIds = payments.map((payment) => payment.id);
    const allocations = paymentIds.length
      ? await this.db
          .select()
          .from(supplierPaymentAllocations)
          .where(inArray(supplierPaymentAllocations.paymentId, paymentIds))
      : [];
    let balance = '0';
    for (const bill of bills) balance = addQuantities(balance, bill.total);
    for (const allocation of allocations) balance = subtractQuantities(balance, allocation.amount);
    return { supplierId, balance };
  }

  private async getInTx(tx: FinanceTransaction, organizationId: string, id: string) {
    const [payment] = await tx
      .select()
      .from(supplierPayments)
      .where(and(eq(supplierPayments.id, id), eq(supplierPayments.organizationId, organizationId)))
      .limit(1);
    if (!payment) throw new NotFoundException('Supplier payment not found');
    return payment;
  }
}
