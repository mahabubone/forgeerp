import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  goodsIssueLines,
  goodsIssues,
  products,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities } from '../inventory/inventory-math';
import { movementTypeForPurpose } from './procurement-math';
import { nextDocumentNumber } from './numbering';
import { CreateGoodsIssueDto } from './dto';

@Injectable()
export class GoodsIssuesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  create(organizationId: string, dto: CreateGoodsIssueDto, actor: RequestUser) {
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
        if (addQuantities(line.quantity, '0') === '0.000000') {
          throw new BadRequestException('Quantity must be positive');
        }
        const [product] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, line.productId), eq(products.organizationId, organizationId)))
          .limit(1);
        if (!product || product.status !== 'active') {
          throw new BadRequestException('Product does not exist or is inactive');
        }
      }

      const number = await nextDocumentNumber(tx, organizationId, 'goods_issue', 'ISS');
      const [issue] = await tx
        .insert(goodsIssues)
        .values({
          organizationId,
          number,
          warehouseId: dto.warehouseId,
          issueDate: new Date(dto.issueDate),
          purpose: dto.purpose,
          sourceType: dto.sourceType,
          sourceReference: dto.sourceReference?.trim() ?? null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();
      for (const line of dto.lines) {
        await tx.insert(goodsIssueLines).values({
          issueId: issue.id,
          productId: line.productId,
          quantity: line.quantity,
          note: line.note?.trim() ?? null,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'goods_issue.created',
        entityType: 'goods_issue',
        entityId: issue.id,
        summary: `Created goods issue ${issue.number}`,
      });
      return issue;
    });
  }

  async get(organizationId: string, id: string) {
    const [issue] = await this.db
      .select()
      .from(goodsIssues)
      .where(and(eq(goodsIssues.id, id), eq(goodsIssues.organizationId, organizationId)))
      .limit(1);
    if (!issue) throw new NotFoundException('Goods issue not found');
    const lines = await this.db
      .select()
      .from(goodsIssueLines)
      .where(eq(goodsIssueLines.issueId, id));
    return { ...issue, lines };
  }

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(goodsIssues)
      .where(
        status
          ? and(eq(goodsIssues.organizationId, organizationId), eq(goodsIssues.status, status))
          : eq(goodsIssues.organizationId, organizationId),
      );
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [issue] = await tx
        .select()
        .from(goodsIssues)
        .where(and(eq(goodsIssues.id, id), eq(goodsIssues.organizationId, organizationId)))
        .for('update');
      if (!issue) throw new NotFoundException('Goods issue not found');
      if (issue.status !== 'DRAFT') throw new BadRequestException('Only a draft issue can be posted');

      const lines = await tx
        .select()
        .from(goodsIssueLines)
        .where(eq(goodsIssueLines.issueId, id));
      for (const line of lines) {
        await this.stock.applyOutboundTx(tx, {
          organizationId,
          productId: line.productId,
          warehouseId: issue.warehouseId,
          quantity: line.quantity,
          movementType: movementTypeForPurpose(issue.purpose),
          movementDate: issue.issueDate,
          sourceType: 'goods_issue',
          sourceReference: issue.sourceReference ?? issue.number,
          actorId: actor.userId,
        });
      }

      const [posted] = await tx
        .update(goodsIssues)
        .set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() })
        .where(eq(goodsIssues.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'goods_issue.posted',
        entityType: 'goods_issue',
        entityId: id,
        summary: `Posted goods issue ${issue.number}`,
      });
      return posted;
    });
  }
}
