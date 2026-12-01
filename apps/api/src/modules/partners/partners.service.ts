import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { customers, suppliers } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { isUniqueViolation } from '../../common/db-errors';
import { AuditService } from '../access/audit.service';
import {
  CreateCustomerDto,
  CreateSupplierDto,
  UpdateCustomerDto,
  UpdateSupplierDto,
} from './dto';

type CustomerRow = typeof customers.$inferSelect;
type SupplierRow = typeof suppliers.$inferSelect;

@Injectable()
export class PartnersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async listCustomers(organizationId: string, status?: string, actor?: RequestUser) {
    const rows = await this.db
      .select()
      .from(customers)
      .where(
        status
          ? and(eq(customers.organizationId, organizationId), eq(customers.status, status))
          : eq(customers.organizationId, organizationId),
      );
    return rows.map((row) => this.projectCustomer(row, actor));
  }

  async getCustomer(organizationId: string, id: string, actor: RequestUser) {
    const [row] = await this.customerInOrganization(organizationId, id);
    if (!row) throw new NotFoundException('Customer not found');
    return this.projectCustomer(row, actor);
  }

  async createCustomer(organizationId: string, dto: CreateCustomerDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(customers)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          contacts: dto.contacts ?? [],
          billingAddress: dto.billingAddress ?? {},
          shippingAddress: dto.shippingAddress ?? {},
          paymentTerms: dto.paymentTerms?.trim() ?? null,
          taxReference: dto.taxReference?.trim() ?? null,
          creditLimit: dto.creditLimit ?? null,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'customer.created',
        entityType: 'customer',
        entityId: created.id,
        summary: `Created customer ${created.code}`,
      });
      return this.projectCustomer(created, actor);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Customer code already in use');
      throw error;
    }
  }

  async updateCustomer(
    organizationId: string,
    id: string,
    dto: UpdateCustomerDto,
    actor: RequestUser,
  ) {
    const [existing] = await this.customerInOrganization(organizationId, id);
    if (!existing) throw new NotFoundException('Customer not found');

    const [updated] = await this.db
      .update(customers)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.contacts !== undefined ? { contacts: dto.contacts } : {}),
        ...(dto.billingAddress !== undefined ? { billingAddress: dto.billingAddress } : {}),
        ...(dto.shippingAddress !== undefined ? { shippingAddress: dto.shippingAddress } : {}),
        ...(dto.paymentTerms !== undefined ? { paymentTerms: dto.paymentTerms.trim() } : {}),
        ...(dto.taxReference !== undefined ? { taxReference: dto.taxReference.trim() } : {}),
        ...(dto.creditLimit !== undefined ? { creditLimit: dto.creditLimit } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(customers.id, id))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'customer.updated',
      entityType: 'customer',
      entityId: id,
      summary: 'Customer updated',
    });
    return this.projectCustomer(updated, actor);
  }

  async listSuppliers(organizationId: string, status?: string, actor?: RequestUser) {
    const rows = await this.db
      .select()
      .from(suppliers)
      .where(
        status
          ? and(eq(suppliers.organizationId, organizationId), eq(suppliers.status, status))
          : eq(suppliers.organizationId, organizationId),
      );
    return rows.map((row) => this.projectSupplier(row, actor));
  }

  async getSupplier(organizationId: string, id: string, actor: RequestUser) {
    const [row] = await this.supplierInOrganization(organizationId, id);
    if (!row) throw new NotFoundException('Supplier not found');
    return this.projectSupplier(row, actor);
  }

  async createSupplier(organizationId: string, dto: CreateSupplierDto, actor: RequestUser) {
    if (dto.bankDetails) this.assertBankWrite(actor);
    try {
      const [created] = await this.db
        .insert(suppliers)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          contacts: dto.contacts ?? [],
          address: dto.address ?? {},
          paymentTerms: dto.paymentTerms?.trim() ?? null,
          leadTimeNotes: dto.leadTimeNotes?.trim() ?? null,
          bankDetails: dto.bankDetails ?? null,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'supplier.created',
        entityType: 'supplier',
        entityId: created.id,
        summary: `Created supplier ${created.code}`,
      });
      return this.projectSupplier(created, actor);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Supplier code already in use');
      throw error;
    }
  }

  async updateSupplier(
    organizationId: string,
    id: string,
    dto: UpdateSupplierDto,
    actor: RequestUser,
  ) {
    const [existing] = await this.supplierInOrganization(organizationId, id);
    if (!existing) throw new NotFoundException('Supplier not found');
    if (dto.bankDetails) this.assertBankWrite(actor);

    const [updated] = await this.db
      .update(suppliers)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.contacts !== undefined ? { contacts: dto.contacts } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.paymentTerms !== undefined ? { paymentTerms: dto.paymentTerms.trim() } : {}),
        ...(dto.leadTimeNotes !== undefined ? { leadTimeNotes: dto.leadTimeNotes.trim() } : {}),
        ...(dto.bankDetails !== undefined ? { bankDetails: dto.bankDetails } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(suppliers.id, id))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'supplier.updated',
      entityType: 'supplier',
      entityId: id,
      summary: 'Supplier updated',
    });
    return this.projectSupplier(updated, actor);
  }

  private projectCustomer(row: CustomerRow, actor?: RequestUser) {
    if (actor?.permissions.includes('partner.credit.view')) return row;
    const projected: Partial<CustomerRow> = { ...row };
    delete projected.creditLimit;
    return projected;
  }

  private projectSupplier(row: SupplierRow, actor?: RequestUser) {
    if (actor?.permissions.includes('bank.view')) return row;
    const projected: Partial<SupplierRow> = { ...row };
    delete projected.bankDetails;
    return projected;
  }

  private assertBankWrite(actor: RequestUser) {
    if (!actor.permissions.includes('bank.manage')) {
      throw new ForbiddenException('You do not have permission to change bank details');
    }
  }

  private customerInOrganization(organizationId: string, id: string) {
    return this.db
      .select()
      .from(customers)
      .where(and(eq(customers.id, id), eq(customers.organizationId, organizationId)))
      .limit(1);
  }

  private supplierInOrganization(organizationId: string, id: string) {
    return this.db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, id), eq(suppliers.organizationId, organizationId)))
      .limit(1);
  }
}
