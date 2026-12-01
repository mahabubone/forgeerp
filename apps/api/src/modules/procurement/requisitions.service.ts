import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  products,
  purchaseRequisitionLines,
  purchaseRequisitions,
  units,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { isNonNegativeDecimal } from '../inventory/inventory-math';
import { PurchaseOrdersService } from './purchase-orders.service';
import { nextDocumentNumber } from './numbering';
import {
  ConvertRequisitionDto,
  CreateRequisitionDto,
  RejectDocumentDto,
} from './dto';

@Injectable()
export class RequisitionsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(PurchaseOrdersService) private readonly purchaseOrders: PurchaseOrdersService,
  ) {}

  create(organizationId: string, dto: CreateRequisitionDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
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
        if (!isNonNegativeDecimal(line.quantity) || line.quantity === '0') {
          throw new BadRequestException('Quantity must be a positive decimal');
        }
        const [product] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, line.productId), eq(products.organizationId, organizationId)))
          .limit(1);
        if (!product || product.status !== 'active') {
          throw new BadRequestException('Product does not exist or is inactive');
        }
        const [unit] = await tx
          .select()
          .from(units)
          .where(and(eq(units.id, line.unitId), eq(units.organizationId, organizationId)))
          .limit(1);
        if (!unit || unit.status !== 'active') {
          throw new BadRequestException('Unit does not exist or is inactive');
        }
      }

      const number = await nextDocumentNumber(tx, organizationId, 'purchase_requisition', 'PR');
      const [requisition] = await tx
        .insert(purchaseRequisitions)
        .values({
          organizationId,
          number,
          requesterId: actor.userId,
          warehouseId: dto.warehouseId,
          neededDate: dto.neededDate ? new Date(dto.neededDate) : null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();
      for (const line of dto.lines) {
        await tx.insert(purchaseRequisitionLines).values({
          requisitionId: requisition.id,
          productId: line.productId,
          quantity: line.quantity,
          unitId: line.unitId,
          note: line.note?.trim() ?? null,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'purchase_requisition.created',
        entityType: 'purchase_requisition',
        entityId: requisition.id,
        summary: `Created requisition ${requisition.number}`,
      });
      return requisition;
    });
  }

  async get(organizationId: string, id: string) {
    const [requisition] = await this.db
      .select()
      .from(purchaseRequisitions)
      .where(
        and(
          eq(purchaseRequisitions.id, id),
          eq(purchaseRequisitions.organizationId, organizationId),
        ),
      )
      .limit(1);
    if (!requisition) throw new NotFoundException('Requisition not found');
    const lines = await this.db
      .select()
      .from(purchaseRequisitionLines)
      .where(eq(purchaseRequisitionLines.requisitionId, id));
    return { ...requisition, lines };
  }

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(purchaseRequisitions)
      .where(
        status
          ? and(
              eq(purchaseRequisitions.organizationId, organizationId),
              eq(purchaseRequisitions.status, status),
            )
          : eq(purchaseRequisitions.organizationId, organizationId),
      );
  }

  submit(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['DRAFT'], 'SUBMITTED', actor, {});
  }

  approve(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'APPROVED', actor, {});
  }

  reject(organizationId: string, id: string, dto: RejectDocumentDto, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'REJECTED', actor, {
      rejectedReason: dto.reason,
    });
  }

  async convert(
    organizationId: string,
    id: string,
    dto: ConvertRequisitionDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [requisition] = await tx
        .select()
        .from(purchaseRequisitions)
        .where(
          and(
            eq(purchaseRequisitions.id, id),
            eq(purchaseRequisitions.organizationId, organizationId),
          ),
        )
        .for('update');
      if (!requisition) throw new NotFoundException('Requisition not found');
      if (requisition.status === 'CONVERTED' && requisition.purchaseOrderId) {
        return { status: 'CONVERTED', purchaseOrderId: requisition.purchaseOrderId };
      }
      if (requisition.status !== 'APPROVED') {
        throw new BadRequestException('Only an approved requisition can be converted');
      }

      const lines = await tx
        .select()
        .from(purchaseRequisitionLines)
        .where(eq(purchaseRequisitionLines.requisitionId, id));
      if (lines.length === 0) throw new BadRequestException('Requisition has no lines');

      const orderLines = [];
      for (const line of lines) {
        const [product] = await tx
          .select({ purchasePrice: products.purchasePrice })
          .from(products)
          .where(eq(products.id, line.productId))
          .limit(1);
        orderLines.push({
          productId: line.productId,
          quantity: line.quantity,
          unitId: line.unitId,
          unitPrice: product?.purchasePrice ?? '0',
        });
      }

      const order = await this.purchaseOrders.createInTx(
        tx,
        organizationId,
        {
          supplierId: dto.supplierId,
          warehouseId: requisition.warehouseId,
          requisitionId: requisition.id,
          orderDate: dto.orderDate,
          expectedDate: dto.expectedDate,
          lines: orderLines,
        },
        actor,
      );

      await tx
        .update(purchaseRequisitions)
        .set({ status: 'CONVERTED', purchaseOrderId: order.id, updatedAt: new Date() })
        .where(eq(purchaseRequisitions.id, id));
      return { status: 'CONVERTED', purchaseOrderId: order.id };
    });
  }

  private async transition(
    organizationId: string,
    id: string,
    from: string[],
    to: string,
    actor: RequestUser,
    extra: Record<string, unknown>,
  ) {
    return this.db.transaction(async (tx) => {
      const [requisition] = await tx
        .select()
        .from(purchaseRequisitions)
        .where(
          and(
            eq(purchaseRequisitions.id, id),
            eq(purchaseRequisitions.organizationId, organizationId),
          ),
        )
        .for('update');
      if (!requisition) throw new NotFoundException('Requisition not found');
      if (!from.includes(requisition.status)) {
        throw new BadRequestException(`Invalid transition from ${requisition.status} to ${to}`);
      }
      const [updated] = await tx
        .update(purchaseRequisitions)
        .set({ status: to, ...extra, updatedAt: new Date() })
        .where(eq(purchaseRequisitions.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: `purchase_requisition.${to.toLowerCase()}`,
        entityType: 'purchase_requisition',
        entityId: id,
        summary: `Requisition ${requisition.number} moved to ${to}`,
      });
      return updated;
    });
  }
}
