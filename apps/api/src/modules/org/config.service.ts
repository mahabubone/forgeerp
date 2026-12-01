import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, documentSequences, paymentTerms, taxRates } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreatePaymentTermDto, CreateTaxRateDto, UpdateDocumentNumberingDto, UpdatePaymentTermDto, UpdateTaxRateDto } from './config-dto';

@Injectable()
export class ConfigService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  listPaymentTerms(organizationId: string) {
    return this.db.select().from(paymentTerms).where(eq(paymentTerms.organizationId, organizationId));
  }

  async createPaymentTerm(organizationId: string, dto: CreatePaymentTermDto, actor: RequestUser) {
    try {
      const [created] = await this.db.insert(paymentTerms).values({ organizationId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), description: dto.description?.trim() ?? null }).returning();
      await this.db.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'payment_term.created', entityType: 'payment_term', entityId: created.id, summary: `Created payment term ${created.code}` });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Payment-term code already in use');
      throw error;
    }
  }

  async updatePaymentTerm(organizationId: string, id: string, dto: UpdatePaymentTermDto, _actor: RequestUser) {
    const [existing] = await this.db.select().from(paymentTerms).where(and(eq(paymentTerms.id, id), eq(paymentTerms.organizationId, organizationId))).limit(1);
    if (!existing) throw new NotFoundException('Payment term not found');
    const [updated] = await this.db.update(paymentTerms).set({ ...(dto.name !== undefined ? { name: dto.name.trim() } : {}), ...(dto.description !== undefined ? { description: dto.description.trim() } : {}), ...(dto.status !== undefined ? { status: dto.status } : {}), updatedAt: new Date() }).where(eq(paymentTerms.id, id)).returning();
    return updated;
  }

  listTaxRates(organizationId: string) {
    return this.db.select().from(taxRates).where(eq(taxRates.organizationId, organizationId));
  }

  async createTaxRate(organizationId: string, dto: CreateTaxRateDto, actor: RequestUser) {
    try {
      const [created] = await this.db.insert(taxRates).values({ organizationId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), rate: dto.rate }).returning();
      await this.db.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'tax_rate.created', entityType: 'tax_rate', entityId: created.id, summary: `Created tax rate ${created.code}` });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Tax code already in use');
      throw error;
    }
  }

  async updateTaxRate(organizationId: string, id: string, dto: UpdateTaxRateDto, _actor: RequestUser) {
    const [existing] = await this.db.select().from(taxRates).where(and(eq(taxRates.id, id), eq(taxRates.organizationId, organizationId))).limit(1);
    if (!existing) throw new NotFoundException('Tax rate not found');
    const [updated] = await this.db.update(taxRates).set({ ...(dto.name !== undefined ? { name: dto.name.trim() } : {}), ...(dto.rate !== undefined ? { rate: dto.rate } : {}), ...(dto.status !== undefined ? { status: dto.status } : {}), updatedAt: new Date() }).where(eq(taxRates.id, id)).returning();
    return updated;
  }

  listDocumentNumbering(organizationId: string) {
    return this.db.select().from(documentSequences).where(eq(documentSequences.organizationId, organizationId));
  }

  async updateDocumentNumbering(organizationId: string, documentType: string, dto: UpdateDocumentNumberingDto, _actor: RequestUser) {
    const [existing] = await this.db.select().from(documentSequences).where(and(eq(documentSequences.organizationId, organizationId), eq(documentSequences.documentType, documentType))).limit(1);
    if (!existing) {
      const [created] = await this.db.insert(documentSequences).values({ organizationId, documentType, prefix: dto.prefix?.trim() || documentType.toUpperCase(), resetPolicy: dto.resetPolicy ?? 'never' }).returning();
      return created;
    }
    const [updated] = await this.db.update(documentSequences).set({ ...(dto.prefix !== undefined ? { prefix: dto.prefix.trim() } : {}), ...(dto.resetPolicy !== undefined ? { resetPolicy: dto.resetPolicy } : {}), updatedAt: new Date() }).where(eq(documentSequences.id, existing.id)).returning();
    return updated;
  }
}