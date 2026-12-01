import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  customers,
  products,
  quotationLines,
  quotations,
  units,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { nextDocumentNumber } from '../procurement/numbering';
import { salesLineTotal } from './sales-math';
import { SalesOrdersService } from './sales-orders.service';
import { CreateQuotationDto, RejectDto } from './dto';

@Injectable()
export class QuotationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(SalesOrdersService) private readonly salesOrders: SalesOrdersService,
  ) {}

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(quotations)
      .where(
        status
          ? and(eq(quotations.organizationId, organizationId), eq(quotations.status, status))
          : eq(quotations.organizationId, organizationId),
      );
  }

  async get(organizationId: string, id: string) {
    const [quotation] = await this.db
      .select()
      .from(quotations)
      .where(and(eq(quotations.id, id), eq(quotations.organizationId, organizationId)))
      .limit(1);
    if (!quotation) throw new NotFoundException('Quotation not found');
    const lines = await this.db
      .select()
      .from(quotationLines)
      .where(eq(quotationLines.quotationId, id));
    return { ...quotation, lines };
  }

  create(organizationId: string, dto: CreateQuotationDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [customer] = await tx
        .select()
        .from(customers)
        .where(and(eq(customers.id, dto.customerId), eq(customers.organizationId, organizationId)))
        .limit(1);
      if (!customer || customer.status !== 'active') {
        throw new BadRequestException('Customer does not exist or is inactive');
      }
      const [warehouse] = await tx
        .select()
        .from(warehouses)
        .where(
          and(eq(warehouses.id, dto.warehouseId), eq(warehouses.organizationId, organizationId)),
        )
        .limit(1);
      if (!warehouse || warehouse.status !== 'active') {
        throw new BadRequestException('Warehouse does not exist or is inactive');
      }
      for (const line of dto.lines) {
        await this.validateLine(tx, organizationId, line.productId, line.unitId);
      }

      const number = await nextDocumentNumber(tx, organizationId, 'quotation', 'QT');
      const [quotation] = await tx
        .insert(quotations)
        .values({
          organizationId,
          number,
          customerId: dto.customerId,
          warehouseId: dto.warehouseId,
          quotationDate: new Date(dto.quotationDate),
          validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();
      for (const line of dto.lines) {
        await tx.insert(quotationLines).values({
          quotationId: quotation.id,
          productId: line.productId,
          quantity: line.quantity,
          unitId: line.unitId,
          unitPrice: line.unitPrice,
          lineTotal: salesLineTotal(line.quantity, line.unitPrice),
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'quotation.created',
        entityType: 'quotation',
        entityId: quotation.id,
        summary: `Created quotation ${quotation.number}`,
      });
      return quotation;
    });
  }

  submit(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['DRAFT'], 'SUBMITTED', actor);
  }

  approve(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'APPROVED', actor);
  }

  reject(organizationId: string, id: string, dto: RejectDto, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'REJECTED', actor, {
      notes: dto.reason,
    });
  }

  convert(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [quotation] = await tx
        .select()
        .from(quotations)
        .where(and(eq(quotations.id, id), eq(quotations.organizationId, organizationId)))
        .for('update');
      if (!quotation) throw new NotFoundException('Quotation not found');
      if (quotation.status === 'CONVERTED' && quotation.salesOrderId) {
        return { status: 'CONVERTED', salesOrderId: quotation.salesOrderId };
      }
      if (quotation.status !== 'APPROVED') {
        throw new BadRequestException('Only an approved quotation can be converted');
      }
      const lines = await tx
        .select()
        .from(quotationLines)
        .where(eq(quotationLines.quotationId, id));
      if (lines.length === 0) throw new BadRequestException('Quotation has no lines');

      const order = await this.salesOrders.createInTx(
        tx,
        organizationId,
        {
          customerId: quotation.customerId,
          warehouseId: quotation.warehouseId,
          quotationId: quotation.id,
          orderDate: new Date().toISOString().slice(0, 10),
          lines: lines.map((line) => ({
            productId: line.productId,
            quantity: line.quantity,
            unitId: line.unitId,
            unitPrice: line.unitPrice,
          })),
        },
        actor,
      );

      await tx
        .update(quotations)
        .set({ status: 'CONVERTED', salesOrderId: order.id, updatedAt: new Date() })
        .where(eq(quotations.id, id));
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'quotation.converted',
        entityType: 'quotation',
        entityId: id,
        summary: `Converted quotation ${quotation.number}`,
      });
      return { status: 'CONVERTED', salesOrderId: order.id };
    });
  }

  private async transition(
    organizationId: string,
    id: string,
    from: string[],
    to: string,
    actor: RequestUser,
    extra: Record<string, unknown> = {},
  ) {
    return this.db.transaction(async (tx) => {
      const [quotation] = await tx
        .select()
        .from(quotations)
        .where(and(eq(quotations.id, id), eq(quotations.organizationId, organizationId)))
        .for('update');
      if (!quotation) throw new NotFoundException('Quotation not found');
      if (!from.includes(quotation.status)) {
        throw new BadRequestException(`Invalid transition from ${quotation.status} to ${to}`);
      }
      const [updated] = await tx
        .update(quotations)
        .set({ status: to, ...extra, updatedAt: new Date() })
        .where(eq(quotations.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: `quotation.${to.toLowerCase()}`,
        entityType: 'quotation',
        entityId: id,
        summary: `Quotation ${quotation.number} moved to ${to}`,
      });
      return updated;
    });
  }

  private async validateLine(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    organizationId: string,
    productId: string,
    unitId: string,
  ) {
    const [product] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.organizationId, organizationId)))
      .limit(1);
    if (!product || product.status !== 'active') {
      throw new BadRequestException('Product does not exist or is inactive');
    }
    const [unit] = await tx
      .select()
      .from(units)
      .where(and(eq(units.id, unitId), eq(units.organizationId, organizationId)))
      .limit(1);
    if (!unit || unit.status !== 'active') {
      throw new BadRequestException('Unit does not exist or is inactive');
    }
  }
}