import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, branches } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { normalizeBranchCode } from './branch-math';
import { CreateBranchDto, UpdateBranchDto } from './branch-dto';

@Injectable()
export class BranchesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, scopeBranchId: string | null = null) {
    const conditions = [eq(branches.organizationId, organizationId)];
    if (scopeBranchId) conditions.push(eq(branches.id, scopeBranchId));
    return this.db.select().from(branches).where(and(...conditions));
  }

  async create(organizationId: string, dto: CreateBranchDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(branches)
        .values({
          organizationId,
          code: normalizeBranchCode(dto.code),
          name: dto.name.trim(),
          legalEntityReference: dto.legalEntityReference?.trim() ?? null,
          isDefault: false,
          status: 'active',
        })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'branch.created',
        entityType: 'branch',
        entityId: created.id,
        summary: `Created branch ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Branch code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateBranchDto, _actor: RequestUser) {
    const [existing] = await this.db
      .select()
      .from(branches)
      .where(and(eq(branches.id, id), eq(branches.organizationId, organizationId)))
      .limit(1);
    if (!existing) throw new NotFoundException('Branch not found');
    if (dto.status !== undefined && dto.status !== 'active' && dto.status !== 'inactive') {
      throw new BadRequestException('Invalid branch status');
    }
    const [updated] = await this.db
      .update(branches)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.legalEntityReference !== undefined
          ? { legalEntityReference: dto.legalEntityReference.trim() }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(branches.id, id))
      .returning();
    return updated;
  }
}