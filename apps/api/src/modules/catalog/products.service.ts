import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ilike, or } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  categories,
  organizations,
  products,
  unitConversions,
  units,
} from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateProductDto, UpdateProductDto, UpdateTrackingDto } from './dto';
import { UnitsService } from './units.service';

export interface ProductFilters {
  search?: string;
  productType?: string;
  categoryId?: string;
  status?: string;
}

@Injectable()
export class ProductsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(UnitsService) private readonly unitsService: UnitsService,
  ) {}

  list(organizationId: string, filters: ProductFilters) {
    const conditions = [eq(products.organizationId, organizationId)];
    if (filters.search) {
      const term = `%${filters.search.trim()}%`;
      conditions.push(or(ilike(products.name, term), ilike(products.sku, term))!);
    }
    if (filters.productType) conditions.push(eq(products.productType, filters.productType));
    if (filters.categoryId) conditions.push(eq(products.categoryId, filters.categoryId));
    if (filters.status) conditions.push(eq(products.status, filters.status));

    return this.db.select().from(products).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [product] = await this.productInOrganization(organizationId, id);
    if (!product) throw new NotFoundException('Product not found');

    const [category] = product.categoryId
      ? await this.db
          .select({ name: categories.name })
          .from(categories)
          .where(eq(categories.id, product.categoryId))
          .limit(1)
      : [undefined];
    const [baseUnit] = await this.db
      .select({ name: units.name, code: units.code })
      .from(units)
      .where(eq(units.id, product.baseUnitId))
      .limit(1);

    return {
      ...product,
      categoryName: category?.name ?? null,
      baseUnitName: baseUnit?.name ?? null,
      baseUnitCode: baseUnit?.code ?? null,
    };
  }

  async create(organizationId: string, dto: CreateProductDto, actor: RequestUser) {
    await this.unitsService.requireActiveUnit(organizationId, dto.baseUnitId);
    if (dto.categoryId) await this.requireActiveCategory(organizationId, dto.categoryId);

    const [organization] = await this.db
      .select({ baseCurrency: organizations.baseCurrency })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    if (!organization) throw new NotFoundException('Organization not found');

    try {
      const [created] = await this.db
        .insert(products)
        .values({
          organizationId,
          sku: dto.sku.trim().toUpperCase(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          productType: dto.productType,
          categoryId: dto.categoryId ?? null,
          baseUnitId: dto.baseUnitId,
          purchasePrice: dto.purchasePrice ?? null,
          salesPrice: dto.salesPrice ?? null,
          currency: organization.baseCurrency,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'product.created',
        entityType: 'product',
        entityId: created.id,
        summary: `Created product ${created.sku}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('SKU already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateProductDto, actor: RequestUser) {
    const [existing] = await this.productInOrganization(organizationId, id);
    if (!existing) throw new NotFoundException('Product not found');
    if (dto.baseUnitId) await this.unitsService.requireActiveUnit(organizationId, dto.baseUnitId);
    if (dto.categoryId) await this.requireActiveCategory(organizationId, dto.categoryId);

    const nextType = dto.productType ?? existing.productType;
    if (nextType === 'Service' && existing.inventoryTracking) {
      throw new BadRequestException('A service product cannot have inventory tracking enabled');
    }

    const [updated] = await this.db
      .update(products)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.productType !== undefined ? { productType: dto.productType } : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.baseUnitId !== undefined ? { baseUnitId: dto.baseUnitId } : {}),
        ...(dto.purchasePrice !== undefined ? { purchasePrice: dto.purchasePrice } : {}),
        ...(dto.salesPrice !== undefined ? { salesPrice: dto.salesPrice } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'product.updated',
      entityType: 'product',
      entityId: id,
      summary: 'Product updated',
    });
    return updated;
  }

  async getTracking(organizationId: string, id: string) {
    const [product] = await this.productInOrganization(organizationId, id);
    if (!product) throw new NotFoundException('Product not found');
    return {
      inventoryTracking: product.inventoryTracking,
      barcode: product.barcode,
      reorderPoint: product.reorderPoint,
      purchaseUnitId: product.purchaseUnitId,
      salesUnitId: product.salesUnitId,
    };
  }

  async updateTracking(
    organizationId: string,
    id: string,
    dto: UpdateTrackingDto,
    actor: RequestUser,
  ) {
    const [product] = await this.productInOrganization(organizationId, id);
    if (!product) throw new NotFoundException('Product not found');

    const tracking = dto.inventoryTracking ?? product.inventoryTracking;
    if (tracking && product.productType === 'Service') {
      throw new BadRequestException('A service product cannot have inventory tracking enabled');
    }
    if (dto.reorderPoint !== undefined && !tracking) {
      throw new BadRequestException('A reorder point requires inventory tracking to be enabled');
    }
    if (dto.purchaseUnitId) {
      await this.requireConversion(organizationId, dto.purchaseUnitId, product.baseUnitId);
    }
    if (dto.salesUnitId) {
      await this.requireConversion(organizationId, dto.salesUnitId, product.baseUnitId);
    }

    try {
      const [updated] = await this.db
        .update(products)
        .set({
          ...(dto.inventoryTracking !== undefined
            ? { inventoryTracking: dto.inventoryTracking }
            : {}),
          ...(dto.barcode !== undefined ? { barcode: dto.barcode.trim() || null } : {}),
          ...(dto.reorderPoint !== undefined ? { reorderPoint: dto.reorderPoint } : {}),
          ...(dto.purchaseUnitId !== undefined ? { purchaseUnitId: dto.purchaseUnitId } : {}),
          ...(dto.salesUnitId !== undefined ? { salesUnitId: dto.salesUnitId } : {}),
          updatedAt: new Date(),
        })
        .where(eq(products.id, id))
        .returning();

      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'product.tracking_updated',
        entityType: 'product',
        entityId: id,
        summary: 'Product tracking settings updated',
      });
      return {
        inventoryTracking: updated.inventoryTracking,
        barcode: updated.barcode,
        reorderPoint: updated.reorderPoint,
        purchaseUnitId: updated.purchaseUnitId,
        salesUnitId: updated.salesUnitId,
      };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Barcode already in use');
      throw error;
    }
  }

  private async requireConversion(organizationId: string, fromUnitId: string, toUnitId: string) {
    await this.unitsService.requireActiveUnit(organizationId, fromUnitId);
    const [conversion] = await this.db
      .select({ id: unitConversions.id })
      .from(unitConversions)
      .where(
        and(
          eq(unitConversions.organizationId, organizationId),
          eq(unitConversions.fromUnitId, fromUnitId),
          eq(unitConversions.toUnitId, toUnitId),
        ),
      )
      .limit(1);
    if (!conversion) {
      throw new BadRequestException('No explicit conversion exists from the selected unit to the base unit');
    }
  }

  private requireActiveCategory(organizationId: string, categoryId: string) {
    return this.db
      .select({ id: categories.id, status: categories.status })
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.organizationId, organizationId)))
      .limit(1)
      .then(([category]) => {
        if (!category || category.status !== 'active') {
          throw new BadRequestException('Category does not exist or is inactive in this organization');
        }
        return category;
      });
  }

  private productInOrganization(organizationId: string, id: string) {
    return this.db
      .select()
      .from(products)
      .where(and(eq(products.id, id), eq(products.organizationId, organizationId)))
      .limit(1);
  }
}
