import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { customerReceipts, integrationEvents, journals, receiptAllocations } from '../../src/db/schema';
import { IntegrationsService } from '../../src/modules/integrations/integrations.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { signCallback } from '../../src/modules/integrations/signature';
import { resetDatabase } from '../helpers';
import { seedIntegrationFixture, type IntegrationFixture } from '../helpers/integrations-fixture';

let fixture: IntegrationFixture;
let service: IntegrationsService;
const secret = process.env.WEBHOOK_SIGNING_SECRET ?? 'local-demo-webhook-signing-secret';

beforeAll(async () => {
  await resetDatabase();
  fixture = await seedIntegrationFixture();
  service = new IntegrationsService(db, new JournalsService(db, { record: async () => {} } as never));
});

afterAll(async () => {
  // No open handles owned by this suite.
});

describe('integration simulator (integration)', () => {
  it('settles exactly once under concurrent duplicate callbacks', async () => {
    const request = await service.createRequest(
      fixture.organizationId,
      {
        invoiceId: fixture.invoiceId,
        amount: '200',
        currency: 'BDT',
        scenario: 'pending',
        idempotencyKey: 'idem-concurrent-001',
      },
      fixture.actor,
    );
    expect(request.status).toBe('AWAITING_CONFIRMATION');

    const fields = {
      eventId: 'evt-concurrent-001',
      providerReference: request.providerReference,
      eventType: 'payment.succeeded' as const,
      amount: '200.000000',
      currency: 'BDT',
    };
    const callback = { ...fields, signature: signCallback(fields, secret) };
    const results = await Promise.allSettled([
      service.processCallback(fixture.organizationId, callback, fixture.actor),
      service.processCallback(fixture.organizationId, callback, fixture.actor),
      service.processCallback(fixture.organizationId, callback, fixture.actor),
    ]);
    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);

    const receipts = await db
      .select()
      .from(customerReceipts)
      .where(eq(customerReceipts.organizationId, fixture.organizationId));
    const postedJournals = await db
      .select()
      .from(journals)
      .where(and(eq(journals.organizationId, fixture.organizationId), eq(journals.sourceType, 'mock_payment_request')));
    expect(receipts).toHaveLength(1);
    expect(postedJournals).toHaveLength(1);
    expect(postedJournals[0].status).toBe('POSTED');

    const allocations = await db
      .select()
      .from(receiptAllocations)
      .where(eq(receiptAllocations.receiptId, receipts[0].id));
    expect(allocations).toHaveLength(1);
    expect(allocations[0].amount).toBe('200.000000');

    const events = await db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.eventId, fields.eventId));
    expect(events).toHaveLength(1);
    expect(events[0].processingStatus).toBe('ACCEPTED');
  });

  it('scopes requests and events strictly to the authenticated organization', async () => {
    const otherRequest = await service.createRequest(
      fixture.otherOrganizationId,
      {
        invoiceId: fixture.otherInvoiceId,
        amount: '100',
        currency: 'BDT',
        scenario: 'success',
        idempotencyKey: 'idem-other-org-001',
      },
      { ...fixture.actor, activeOrganizationId: fixture.otherOrganizationId },
    );
    await expect(service.getRequest(fixture.organizationId, otherRequest.id)).rejects.toThrow('Payment request not found');
    const primaryRequests = await service.listRequests(fixture.organizationId);
    expect(primaryRequests.every((row) => row.organizationId === fixture.organizationId)).toBe(true);
    const primaryEvents = await service.listEvents(fixture.organizationId);
    expect(primaryEvents.every((row) => row.organizationId === fixture.organizationId)).toBe(true);
  });
});
