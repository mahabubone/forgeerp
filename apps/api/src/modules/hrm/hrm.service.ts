import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, employees } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateEmployeeDto, UpdateEmployeeDto } from './hrm-dto';

@Injectable()
export class HrmService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(employees).where(eq(employees.organizationId, organizationId));
  }

  async create(organizationId: string, dto: CreateEmployeeDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(employees)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          email: dto.email?.trim() ?? null,
          department: dto.department?.trim() ?? null,
          title: dto.title?.trim() ?? null,
          manager: dto.manager?.trim() ?? null,
          hireDate: dto.hireDate ? new Date(dto.hireDate) : null,
          userId: dto.userId ?? null,
        })
        .returning();
      await this.db.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'employee.created',
        entityType: 'employee',
        entityId: created.id,
        summary: `Created employee ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Employee code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateEmployeeDto, _actor: RequestUser) {
    const [existing] = await this.db
      .select()
      .from(employees)
      .where(and(eq(employees.id, id), eq(employees.organizationId, organizationId)))
      .limit(1);
    if (!existing) throw new NotFoundException('Employee not found');
    const [updated] = await this.db
      .update(employees)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.department !== undefined ? { department: dto.department?.trim() ?? null } : {}),
        ...(dto.title !== undefined ? { title: dto.title?.trim() ?? null } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(employees.id, id))
      .returning();
    return updated;
  }
}