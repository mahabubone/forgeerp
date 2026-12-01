import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { PartnersService } from '../../src/modules/partners/partners.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const partners = new PartnersService(db, audit);

async function seedOrganization() {
  const [user] = await db
    .insert(users)
    .values({ email: 'partners@tenant.test', passwordHash: 'test-hash', fullName: 'Partner User' })
    .returning();
  const org = await orgService.create(
    { name: 'Partners Org', businessIdentifier: 'PARTNERS', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  return {
    org,
    fullActor: actorFor(user.id, org.id, [
      'partner.view',
      'partner.manage',
      'partner.credit.view',
      'bank.view',
      'bank.manage',
    ]),
    limitedActor: actorFor(user.id, org.id, ['partner.view']),
  };
}

describe('business partner persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('stores contacts and credit limits and rejects duplicate codes', async () => {
    const { org, fullActor } = await seedOrganization();
    const customer = await partners.createCustomer(
      org.id,
      {
        code: 'cust-001',
        name: 'Example Customer',
        contacts: [{ name: 'Buyer', email: 'buyer@example.test' }],
        creditLimit: '100000',
      },
      fullActor,
    );
    expect(customer.code).toBe('CUST-001');
    expect(customer.creditLimit).toBe('100000.000000');

    await expect(
      partners.createCustomer(org.id, { code: 'CUST-001', name: 'Duplicate' }, fullActor),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('projects sensitive fields out of responses without the required permission', async () => {
    const { org, fullActor, limitedActor } = await seedOrganization();
    await partners.createCustomer(
      org.id,
      { code: 'CUST-002', name: 'Customer Two', creditLimit: '50000' },
      fullActor,
    );
    await partners.createSupplier(
      org.id,
      { code: 'SUP-001', name: 'Supplier One', bankDetails: { bankName: 'Example Bank' } },
      fullActor,
    );

    const customers = await partners.listCustomers(org.id, undefined, limitedActor);
    expect(customers).toHaveLength(1);
    expect('creditLimit' in customers[0]).toBe(false);

    const suppliers = await partners.listSuppliers(org.id, undefined, limitedActor);
    expect(suppliers).toHaveLength(1);
    expect('bankDetails' in suppliers[0]).toBe(false);
  });
});
