import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { categories } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto';

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(categories)
      .where(
        status
          ? and(eq(categories.organizationId, organizationId), eq(categories.status, status))
          : eq(categories.organizationId, organizationId),
      );
  }

  async create(organizationId: string, dto: CreateCategoryDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(categories)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'category.created',
        entityType: 'category',
        entityId: created.id,
        summary: `Created category ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Category code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateCategoryDto, actor: RequestUser) {
    const [existing] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.organizationId, organizationId)))
      .limit(1);
    if (!existing) throw new NotFoundException('Category not found');

    const [updated] = await this.db
      .update(categories)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'category.updated',
      entityType: 'category',
      entityId: id,
      summary: 'Category updated',
    });
    return updated;
  }
}
