import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { products, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { BomsService } from '../../src/modules/manufacturing/boms.service';
import { WorkOrdersService } from '../../src/modules/manufacturing/work-orders.service';
import { MaterialIssuesService } from '../../src/modules/manufacturing/material-issues.service';
import { ProductionOutputsService } from '../../src/modules/manufacturing/production-outputs.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const boms = new BomsService(db, audit);
const workOrders = new WorkOrdersService(db, audit, stockService);
const issues = new MaterialIssuesService(db, audit, stockService);
const outputs = new ProductionOutputsService(db, audit, stockService);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'production@tenant.test', passwordHash: 'test', fullName: 'Planner' })
    .returning();
  const org = await orgService.create(
    { name: 'Manufacturing Org', businessIdentifier: 'MFG-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'production.view', 'production.plan', 'production.execute',
    'inventory.view', 'inventory.receive', 'inventory.issue',
  ]);
  const sourceWarehouse = await warehouseService.create(org.id, { code: 'RAW', name: 'Raw Materials' }, actor);
  const outputWarehouse = await warehouseService.create(org.id, { code: 'FG', name: 'Finished Goods' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [board] = await db.insert(products).values({
    organizationId: org.id, sku: 'BOARD', name: 'Board', productType: 'Raw Material', baseUnitId: unit.id,
  }).returning();
  const [screw] = await db.insert(products).values({
    organizationId: org.id, sku: 'SCREW', name: 'Screw', productType: 'Raw Material', baseUnitId: unit.id,
  }).returning();
  const [desk] = await db.insert(products).values({
    organizationId: org.id, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  await stockService.postOpeningBalance(org.id, {
    productId: board.id, warehouseId: sourceWarehouse.id, quantity: '100', unitCost: '10', movementDate: '2026-11-30',
  }, actor);
  await stockService.postOpeningBalance(org.id, {
    productId: screw.id, warehouseId: sourceWarehouse.id, quantity: '1000', unitCost: '1', movementDate: '2026-11-30',
  }, actor);
  return { org, actor, sourceWarehouse, outputWarehouse, unit, board, screw, desk };
}

async function activeBom(ctx: Awaited<ReturnType<typeof seed>>) {
  const bom = await boms.create(ctx.org.id, {
    productId: ctx.desk.id,
    notes: 'Desk BOM',
    components: [
      { componentProductId: ctx.board.id, quantity: '2', unitId: ctx.unit.id },
      { componentProductId: ctx.screw.id, quantity: '20', unitId: ctx.unit.id, scrapPercent: '10' },
    ],
  }, ctx.actor);
  await boms.activate(ctx.org.id, bom.id, ctx.actor);
  return boms.get(ctx.org.id, bom.id);
}

describe('manufacturing persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('creates and activates a BOM with one active revision and immutability', async () => {
    const ctx = await seed();
    const bom = await boms.create(ctx.org.id, {
      productId: ctx.desk.id,
      components: [{ componentProductId: ctx.board.id, quantity: '2', unitId: ctx.unit.id }],
    }, ctx.actor);
    expect(bom.status).toBe('DRAFT');
    await boms.activate(ctx.org.id, bom.id, ctx.actor);
    const active = await boms.get(ctx.org.id, bom.id);
    expect(active.status).toBe('ACTIVE');

    await expect(
      boms.update(ctx.org.id, bom.id, { notes: 'edited' }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);

    const second = await boms.create(ctx.org.id, {
      productId: ctx.desk.id,
      components: [{ componentProductId: ctx.board.id, quantity: '3', unitId: ctx.unit.id }],
    }, ctx.actor);
    await boms.activate(ctx.org.id, second.id, ctx.actor);
    expect((await boms.get(ctx.org.id, bom.id)).status).toBe('INACTIVE');
    expect((await boms.get(ctx.org.id, second.id)).status).toBe('ACTIVE');
  });

  it('creates a work order with calculated requirements and retains them after release', async () => {
    const ctx = await seed();
    const bom = await activeBom(ctx);
    const workOrder = await workOrders.create(ctx.org.id, {
      productId: ctx.desk.id,
      bomId: bom.id,
      plannedQuantity: '5',
      sourceWarehouseId: ctx.sourceWarehouse.id,
      outputWarehouseId: ctx.outputWarehouse.id,
    }, ctx.actor);

    const detail = await workOrders.get(ctx.org.id, workOrder.id);
    expect(detail.requirements).toHaveLength(2);
    expect(detail.requirements.find((line) => line.componentProductId === ctx.board.id)?.quantity).toBe('10.000000');
    expect(detail.requirements.find((line) => line.componentProductId === ctx.screw.id)?.quantity).toBe('110.000000');

    await workOrders.release(ctx.org.id, workOrder.id, {}, ctx.actor);
    const released = await workOrders.get(ctx.org.id, workOrder.id);
    expect(released.status).toBe('RELEASED');
    expect(released.bomId).toBe(bom.id);
    expect(released.requirements[0].quantity).toBe(detail.requirements[0].quantity);
  });

  it('blocks release on shortages unless acknowledged', async () => {
    const ctx = await seed();
    const bom = await activeBom(ctx);
    const workOrder = await workOrders.create(ctx.org.id, {
      productId: ctx.desk.id,
      bomId: bom.id,
      plannedQuantity: '100',
      sourceWarehouseId: ctx.sourceWarehouse.id,
      outputWarehouseId: ctx.outputWarehouse.id,
    }, ctx.actor);
    await expect(workOrders.release(ctx.org.id, workOrder.id, {}, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);
    await workOrders.release(ctx.org.id, workOrder.id, { acknowledgeShortages: true }, ctx.actor);
    expect((await workOrders.get(ctx.org.id, workOrder.id)).status).toBe('RELEASED');
  });

  it('issues materials, records consumption and scrap, and updates stock', async () => {
    const ctx = await seed();
    const bom = await activeBom(ctx);
    const workOrder = await workOrders.create(ctx.org.id, {
      productId: ctx.desk.id, bomId: bom.id, plannedQuantity: '5',
      sourceWarehouseId: ctx.sourceWarehouse.id, outputWarehouseId: ctx.outputWarehouse.id,
    }, ctx.actor);
    await workOrders.release(ctx.org.id, workOrder.id, {}, ctx.actor);

    const detail = await workOrders.get(ctx.org.id, workOrder.id);
    const boardReq = detail.requirements.find((line) => line.componentProductId === ctx.board.id)!;
    await issues.issue(ctx.org.id, workOrder.id, {
      warehouseId: ctx.sourceWarehouse.id,
      issueDate: '2026-11-30',
      lines: [{ requirementId: boardReq.id, quantity: '10' }],
    }, ctx.actor);

    const balances = await stockService.listBalances(ctx.org.id, { productId: ctx.board.id });
    expect(balances[0].onHand).toBe('90.000000');

    await issues.recordConsumption(ctx.org.id, workOrder.id, {
      requirementId: boardReq.id,
      consumedQuantity: '9',
      scrapQuantity: '1',
      scrapReason: 'cutting waste',
    }, ctx.actor);

    const after = await workOrders.get(ctx.org.id, workOrder.id);
    const requirement = after.requirements.find((line) => line.id === boardReq.id)!;
    expect(requirement.consumedQuantity).toBe('9.000000');
    expect(requirement.scrapQuantity).toBe('1.000000');
    expect(requirement.scrapReason).toBe('cutting waste');
  });

  it('records partial and full output, derives cost, and closes', async () => {
    const ctx = await seed();
    const bom = await activeBom(ctx);
    const workOrder = await workOrders.create(ctx.org.id, {
      productId: ctx.desk.id, bomId: bom.id, plannedQuantity: '5',
      sourceWarehouseId: ctx.sourceWarehouse.id, outputWarehouseId: ctx.outputWarehouse.id,
    }, ctx.actor);
    await workOrders.release(ctx.org.id, workOrder.id, {}, ctx.actor);
    await workOrders.start(ctx.org.id, workOrder.id, ctx.actor);

    const detail = await workOrders.get(ctx.org.id, workOrder.id);
    const boardReq = detail.requirements.find((line) => line.componentProductId === ctx.board.id)!;
    await issues.issue(ctx.org.id, workOrder.id, {
      warehouseId: ctx.sourceWarehouse.id, issueDate: '2026-11-30',
      lines: [{ requirementId: boardReq.id, quantity: '10' }],
    }, ctx.actor);

    await outputs.record(ctx.org.id, workOrder.id, { quantity: '3', outputDate: '2026-11-30' }, ctx.actor);
    expect((await workOrders.get(ctx.org.id, workOrder.id)).status).toBe('PARTIALLY_COMPLETED');

    await expect(
      outputs.record(ctx.org.id, workOrder.id, { quantity: '3', outputDate: '2026-11-30' }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);

    await outputs.record(ctx.org.id, workOrder.id, { quantity: '2', outputDate: '2026-11-30' }, ctx.actor);
    const completed = await workOrders.get(ctx.org.id, workOrder.id);
    expect(completed.status).toBe('COMPLETED');
    expect(completed.completedQuantity).toBe('5.000000');

    const finished = await stockService.listBalances(ctx.org.id, { productId: ctx.desk.id });
    expect(finished[0].onHand).toBe('5.000000');
    expect(finished[0].averageCost).toBe('20.000000');

    const cost = await outputs.cost(ctx.org.id, workOrder.id);
    expect(cost.materialCost).toBe('100.000000');

    await workOrders.close(ctx.org.id, workOrder.id, ctx.actor);
    expect((await workOrders.get(ctx.org.id, workOrder.id)).status).toBe('CLOSED');

    await expect(
      workOrders.get('00000000-0000-4000-8000-000000000000', workOrder.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
