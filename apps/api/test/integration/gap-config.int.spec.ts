import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { ConfigService } from '../../src/modules/org/config.service';
import { nextDocumentNumber } from '../../src/modules/procurement/numbering';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const config = new ConfigService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'gap-config@tenant.test', passwordHash: 'test', fullName: 'Administrator' })
    .returning();
  const org = await orgService.create(
    { name: 'Gap Config Org', businessIdentifier: 'GAP-CFG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['org.view', 'org.manage']);
  return { user, org, actor };
}

describe('business configuration (integration)', () => {
  beforeEach(resetDatabase);

  it('creates payment terms with unique codes and toggles status', async () => {
    const { org, actor } = await seed();
    const created = await config.createPaymentTerm(org.id, { code: 'net30', name: 'Net 30' }, actor);
    expect(created.code).toBe('NET30');
    expect(created.status).toBe('active');

    await expect(
      config.createPaymentTerm(org.id, { code: 'NET30', name: 'Duplicate' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);

    const updated = await config.updatePaymentTerm(org.id, created.id, { status: 'inactive' }, actor);
    expect(updated.status).toBe('inactive');
    expect(await config.listPaymentTerms(org.id)).toHaveLength(1);
  });

  it('creates tax rates with exact decimal rates and unique codes', async () => {
    const { org, actor } = await seed();
    const created = await config.createTaxRate(org.id, { code: 'vat15', name: 'VAT 15%', rate: '0.15' }, actor);
    expect(created.code).toBe('VAT15');
    expect(created.rate).toBe('0.150000');

    await expect(
      config.createTaxRate(org.id, { code: 'VAT15', name: 'Duplicate', rate: '0.15' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allocates unique document numbers and applies a configured prefix', async () => {
    const { org, actor } = await seed();
    await config.updateDocumentNumbering(org.id, 'sales_order', { prefix: 'SO', resetPolicy: 'yearly' }, actor);

    const first = await db.transaction((tx) => nextDocumentNumber(tx, org.id, 'sales_order', 'SO'));
    const second = await db.transaction((tx) => nextDocumentNumber(tx, org.id, 'sales_order', 'SO'));
    expect(first).toBe(`SO-${new Date().getFullYear()}-000001`);
    expect(second).toBe(`SO-${new Date().getFullYear()}-000002`);
  });

  it('scopes configuration to the organization', async () => {
    const { org, actor } = await seed();
    await config.createPaymentTerm(org.id, { code: 'NET30', name: 'Net 30' }, actor);
    await expect(
      config.updatePaymentTerm('00000000-0000-4000-8000-000000000000', '00000000-0000-4000-8000-000000000000', { status: 'inactive' }, actor),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allocates document numbers concurrently without duplicates', async () => {
    const { org, actor } = await seed();
    await config.updateDocumentNumbering(org.id, 'purchase_order', { prefix: 'PO' }, actor);
    const results = await Promise.all(
      Array.from({ length: 8 }, () => db.transaction((tx) => nextDocumentNumber(tx, org.id, 'purchase_order', 'PO'))),
    );
    expect(new Set(results).size).toBe(8);
  });
});