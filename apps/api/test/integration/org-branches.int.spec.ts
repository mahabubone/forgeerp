import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { BranchesService } from '../../src/modules/org/branches.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const branches = new BranchesService(db, audit);
const warehouses = new WarehousesService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'branch@tenant.test', passwordHash: 'test', fullName: 'Administrator' })
    .returning();
  const org = await orgService.create(
    { name: 'Branch Org', businessIdentifier: 'BRANCH-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['org.view', 'org.manage', 'inventory.view', 'inventory.manage']);
  return { user, org, actor };
}

describe('branches (integration)', () => {
  beforeEach(resetDatabase);

  it('creates exactly one default branch with the organization', async () => {
    const { org, actor } = await seed();
    const list = await branches.list(org.id);
    expect(list).toHaveLength(1);
    expect(list[0].isDefault).toBe(true);
    expect(list[0].code).toBe('MAIN');
    expect(actor.branchId).toBeNull();
  });

  it('creates branches with unique codes and rejects duplicates', async () => {
    const { org, actor } = await seed();
    const created = await branches.create(org.id, { code: 'east', name: 'East Branch' }, actor);
    expect(created.code).toBe('EAST');
    expect(created.isDefault).toBe(false);

    await expect(
      branches.create(org.id, { code: 'EAST', name: 'Duplicate' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await branches.list(org.id)).toHaveLength(2);
  });

  it('limits a branch-scoped member to their branch', async () => {
    const { org, actor } = await seed();
    const east = await branches.create(org.id, { code: 'EAST', name: 'East' }, actor);
    const scoped = actorFor(actor.userId, org.id, ['org.view'], undefined, east.id);

    const visible = await branches.list(org.id, scoped.branchId);
    expect(visible.map((b) => b.id)).toEqual([east.id]);
  });

  it('assigns and filters warehouses by branch', async () => {
    const { org, actor } = await seed();
    const east = await branches.create(org.id, { code: 'EAST', name: 'East' }, actor);
    const eastActor = actorFor(actor.userId, org.id, ['inventory.view', 'inventory.manage'], undefined, east.id);

    const eastWarehouse = await warehouses.create(org.id, { code: 'EWH', name: 'East WH' }, eastActor);
    expect(eastWarehouse.branchId).toBe(east.id);

    const mainActor = actorFor(actor.userId, org.id, ['inventory.view', 'inventory.manage']);
    const mainWarehouse = await warehouses.create(org.id, { code: 'MWH', name: 'Main WH' }, mainActor);
    expect(mainWarehouse.branchId).toBeNull();

    const eastView = await warehouses.list(org.id, undefined, east.id);
    expect(eastView.map((w) => w.id)).toEqual([eastWarehouse.id]);

    const allView = await warehouses.list(org.id, undefined, null);
    expect(allView).toHaveLength(2);
  });

  it('scopes branch updates to the organization', async () => {
    const { org, actor } = await seed();
    const east = await branches.create(org.id, { code: 'EAST', name: 'East' }, actor);
    await expect(
      branches.update('00000000-0000-4000-8000-000000000000', east.id, { name: 'Hacked' }, actor),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});