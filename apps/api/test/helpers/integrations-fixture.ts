import { db } from '../../src/db/client';
import {
  accounts,
  accountingPeriods,
  customers,
  financeSettings,
  organizations,
  roles,
  memberships,
  membershipRoles,
  salesInvoices,
  users,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS, STARTER_ROLES } from '../../src/modules/access/starter-roles';
import type { RequestUser } from '../../src/common/context';

export interface IntegrationFixture {
  organizationId: string;
  invoiceId: string;
  userId: string;
  actor: RequestUser;
  otherOrganizationId: string;
  otherInvoiceId: string;
}

export async function seedIntegrationFixture(): Promise<IntegrationFixture> {
  const suffix = Math.random().toString(36).slice(2, 10);
  const [user] = await db
    .insert(users)
    .values({
      email: `pay-${suffix}@test.local`,
      passwordHash: await hashPassword('Password!123'),
      fullName: 'Payment Tester',
    })
    .returning();

  const createOrg = async (tag: string, amount: string) => {
    const [org] = await db
      .insert(organizations)
      .values({
        name: `Payment Org ${tag}`,
        businessIdentifier: `PAY-${tag}-${suffix}`,
        baseCurrency: 'BDT',
        timezone: 'Asia/Dhaka',
      })
      .returning();
    const [ownerRole] = await db
      .insert(roles)
      .values({ organizationId: org.id, name: 'Organization Owner', permissions: [...ALL_PERMISSIONS] })
      .returning();
    for (const [name, permissions] of Object.entries(STARTER_ROLES)) {
      if (name !== 'Organization Owner') {
        await db.insert(roles).values({ organizationId: org.id, name, permissions });
      }
    }
    const [membership] = await db
      .insert(memberships)
      .values({ organizationId: org.id, userId: user.id, status: 'active' })
      .returning();
    await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: ownerRole.id });

    const accountRows = await db
      .insert(accounts)
      .values(
        [
          ['CASH', 'Cash', 'Asset'],
          ['AR', 'Accounts Receivable', 'Asset'],
          ['REV', 'Sales Revenue', 'Revenue'],
          ['EQ', 'Opening Equity', 'Equity'],
        ].map(([code, name, type]) => ({
          organizationId: org.id,
          code,
          name,
          accountType: type,
        })),
      )
      .returning();
    const byCode = new Map(accountRows.map((row) => [row.code, row.id]));
    await db.insert(financeSettings).values({
      organizationId: org.id,
      arAccountId: byCode.get('AR')!,
      revenueAccountId: byCode.get('REV')!,
      cashAccountId: byCode.get('CASH')!,
    });
    await db.insert(accountingPeriods).values({
      organizationId: org.id,
      code: '2026-12',
      startDate: new Date('2026-12-01'),
      endDate: new Date('2026-12-31'),
      status: 'OPEN',
    });
    const [customer] = await db
      .insert(customers)
      .values({ organizationId: org.id, code: 'CUST-1', name: 'Fictional Customer' })
      .returning();
    const [invoice] = await db
      .insert(salesInvoices)
      .values({
        organizationId: org.id,
        number: `INV-${tag}-${suffix}`,
        customerId: customer.id,
        invoiceDate: new Date('2026-12-01'),
        dueDate: new Date('2026-12-31'),
        status: 'POSTED',
        total: amount,
        currency: 'BDT',
        baseTotal: amount,
      })
      .returning();
    return { org, invoice, membership };
  };

  const primary = await createOrg('A', '2000.000000');
  const other = await createOrg('B', '300.000000');

  return {
    organizationId: primary.org.id,
    invoiceId: primary.invoice.id,
    userId: user.id,
    actor: {
      userId: user.id,
      email: user.email,
      sessionId: '00000000-0000-4000-8000-000000000000',
      activeOrganizationId: primary.org.id,
      membershipId: primary.membership.id,
      branchId: null,
      mustChangePassword: false,
      permissions: [...ALL_PERMISSIONS],
    },
    otherOrganizationId: other.org.id,
    otherInvoiceId: other.invoice.id,
  };
}
