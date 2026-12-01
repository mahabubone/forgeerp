import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, customerActivities, customerContacts, customers } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { ReceivablesService } from '../finance/receivables.service';
import { SalesOrdersService } from '../sales/sales-orders.service';
import { CreateActivityDto, CreateContactDto } from './crm-dto';

@Injectable()
export class CrmService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(ReceivablesService) private readonly receivables: ReceivablesService,
    @Inject(SalesOrdersService) private readonly orders: SalesOrdersService,
  ) {}

  private async requireCustomer(organizationId: string, customerId: string) {
    const [customer] = await this.db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.organizationId, organizationId)))
      .limit(1);
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  listContacts(organizationId: string, customerId?: string) {
    return this.db
      .select()
      .from(customerContacts)
      .where(
        customerId
          ? and(
              eq(customerContacts.organizationId, organizationId),
              eq(customerContacts.customerId, customerId),
            )
          : eq(customerContacts.organizationId, organizationId),
      );
  }

  async createContact(organizationId: string, dto: CreateContactDto, actor: RequestUser) {
    await this.requireCustomer(organizationId, dto.customerId);
    const [created] = await this.db
      .insert(customerContacts)
      .values({
        organizationId,
        customerId: dto.customerId,
        name: dto.name.trim(),
        role: dto.role?.trim() ?? null,
        email: dto.email?.trim() ?? null,
        phone: dto.phone?.trim() ?? null,
      })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'crm_contact.created',
      entityType: 'customer_contact',
      entityId: created.id,
      summary: `Added contact ${created.name}`,
    });
    return created;
  }

  listActivities(organizationId: string, customerId?: string) {
    return this.db
      .select()
      .from(customerActivities)
      .where(
        customerId
          ? and(
              eq(customerActivities.organizationId, organizationId),
              eq(customerActivities.customerId, customerId),
            )
          : eq(customerActivities.organizationId, organizationId),
      )
      .orderBy(desc(customerActivities.activityDate));
  }

  async createActivity(organizationId: string, dto: CreateActivityDto, actor: RequestUser) {
    await this.requireCustomer(organizationId, dto.customerId);
    if (!dto.type.trim() || !dto.summary.trim()) {
      throw new BadRequestException('Type and summary are required');
    }
    const [created] = await this.db
      .insert(customerActivities)
      .values({
        organizationId,
        customerId: dto.customerId,
        type: dto.type.trim(),
        activityDate: new Date(dto.activityDate),
        summary: dto.summary.trim(),
        followUpDate: dto.followUpDate ? new Date(dto.followUpDate) : null,
      })
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'crm_activity.created',
      entityType: 'customer_activity',
      entityId: created.id,
      summary: `Logged ${created.type} activity`,
    });
    return created;
  }

  async customer360(organizationId: string, customerId: string) {
    const customer = await this.requireCustomer(organizationId, customerId);
    const [contacts, activities, financials, orders] = await Promise.all([
      this.listContacts(organizationId, customerId),
      this.listActivities(organizationId, customerId),
      this.receivables.customerDetail(organizationId, customerId),
      this.orders.list(organizationId, { customerId }),
    ]);
    return { customer, contacts, activities, financials, orders };
  }
}