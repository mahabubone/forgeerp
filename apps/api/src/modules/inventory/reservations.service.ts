import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, reservations, stockBalances } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { isUniqueViolation } from '../../common/db-errors';
import { AuditService } from '../access/audit.service';
import { canReserve, isNonNegativeDecimal, addQuantities } from './inventory-math';
import { CreateReservationDto, ReleaseReservationDto } from './dto';

export interface ReservationFilters {
  productId?: string;
  warehouseId?: string;
  status?: string;
  sourceReference?: string;
}

@Injectable()
export class ReservationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, filters: ReservationFilters = {}) {
    const conditions = [eq(reservations.organizationId, organizationId)];
    if (filters.productId) conditions.push(eq(reservations.productId, filters.productId));
    if (filters.warehouseId) conditions.push(eq(reservations.warehouseId, filters.warehouseId));
    if (filters.status) conditions.push(eq(reservations.status, filters.status));
    if (filters.sourceReference) {
      conditions.push(eq(reservations.sourceReference, filters.sourceReference));
    }
    return this.db.select().from(reservations).where(and(...conditions));
  }

  async reserve(organizationId: string, dto: CreateReservationDto, actor: RequestUser) {
    if (!isNonNegativeDecimal(dto.quantity) || addQuantities(dto.quantity, '0') === '0.000000') {
      throw new BadRequestException('Quantity must be a positive decimal');
    }

    if (dto.requestId) {
      const [existing] = await this.db
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.organizationId, organizationId),
            eq(reservations.requestId, dto.requestId),
          ),
        )
        .limit(1);
      if (existing) return existing;
    }

    try {
      return await this.db.transaction(async (tx) => {
        const balanceCondition = and(
          eq(stockBalances.organizationId, organizationId),
          eq(stockBalances.productId, dto.productId),
          eq(stockBalances.warehouseId, dto.warehouseId),
        );
        const [balance] = await tx.select().from(stockBalances).where(balanceCondition).for('update');
        if (!balance) throw new BadRequestException('No stock balance exists for this product and warehouse');

        if (!canReserve(balance.onHand, balance.reserved, dto.quantity)) {
          throw new BadRequestException('Insufficient available quantity');
        }

        const updated = await tx
          .update(stockBalances)
          .set({
            reserved: sql`${stockBalances.reserved} + ${dto.quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(stockBalances.id, balance.id),
              sql`${stockBalances.onHand} - ${stockBalances.reserved} >= ${dto.quantity}`,
            ),
          )
          .returning({ id: stockBalances.id });
        if (updated.length === 0) {
          throw new BadRequestException('Insufficient available quantity');
        }

        const [created] = await tx
          .insert(reservations)
          .values({
            organizationId,
            productId: dto.productId,
            warehouseId: dto.warehouseId,
            quantity: dto.quantity,
            status: 'active',
            sourceType: dto.sourceType,
            sourceReference: dto.sourceReference ?? null,
            requestId: dto.requestId ?? null,
            actorId: actor.userId,
          })
          .returning();

        await tx.insert(auditLogs).values({
          organizationId,
          actorId: actor.userId,
          action: 'reservation.created',
          entityType: 'reservation',
          entityId: created.id,
          summary: `Reserved ${dto.quantity} for ${dto.sourceType}`,
        });
        return created;
      });
    } catch (error) {
      if (dto.requestId && isUniqueViolation(error)) {
        const [existing] = await this.db
          .select()
          .from(reservations)
          .where(
            and(
              eq(reservations.organizationId, organizationId),
              eq(reservations.requestId, dto.requestId),
            ),
          )
          .limit(1);
        if (existing) return existing;
      }
      throw error;
    }
  }

  async release(
    organizationId: string,
    id: string,
    dto: ReleaseReservationDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [reservation] = await tx
        .select()
        .from(reservations)
        .where(
          and(eq(reservations.id, id), eq(reservations.organizationId, organizationId)),
        )
        .for('update');
      if (!reservation) throw new NotFoundException('Reservation not found');
      if (reservation.status !== 'active') return reservation;

      const updated = await tx
        .update(stockBalances)
        .set({
          reserved: sql`${stockBalances.reserved} - ${reservation.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(stockBalances.organizationId, organizationId),
            eq(stockBalances.productId, reservation.productId),
            eq(stockBalances.warehouseId, reservation.warehouseId),
            sql`${stockBalances.reserved} >= ${reservation.quantity}`,
          ),
        )
        .returning({ id: stockBalances.id });
      if (updated.length === 0) {
        throw new BadRequestException('Reservation balance could not be released');
      }

      const [released] = await tx
        .update(reservations)
        .set({
          status: 'released',
          releasedAt: new Date(),
          releaseReason: dto.reason,
          updatedAt: new Date(),
        })
        .where(eq(reservations.id, id))
        .returning();

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'reservation.released',
        entityType: 'reservation',
        entityId: id,
        summary: `Released reservation: ${dto.reason}`,
      });
      return released;
    });
  }
}
