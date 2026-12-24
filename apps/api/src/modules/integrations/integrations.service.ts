import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  customerReceipts,
  customers,
  integrationEvents,
  memberships,
  paymentRequests,
  receiptAllocations,
  salesInvoices,
  smsDeliveries,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { generateSessionToken, hashToken } from '../../common/crypto';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { financeAccountMap } from '../finance/account-map';
import { resolveBaseAmount } from '../finance/currency';
import { JournalsService } from '../finance/journals.service';
import { signCallback, sanitizePayload, verifyCallbackSignature, type CallbackFields } from './signature';
import { isUniqueViolation } from '../../common/db-errors';
import type { CallbackDto, CreatePaymentRequestDto } from './dto';
import {
  PaymentProviderError,
  extractPaystationIpn,
  fetchPaystationStatus,
  initiatePaystationPayment,
  paystationCallbackUrl,
  resolvePaymentProviderId,
  resolvePaystationConfig,
  sanitizePaystationPayload,
} from './payment-provider';
import {
  maskPhone,
  normalizeBdPhone,
  resolveGotismsConfig,
  resolveSmsProviderId,
  sendGotismsSms,
  SmsProviderError,
  type SmsSendResult,
} from './sms-provider';

const SCENARIOS = ['success', 'pending', 'failure', 'timeout'] as const;
type DbTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class IntegrationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  providers() {
    const paymentProvider = resolvePaymentProviderId();
    const smsProvider = resolveSmsProviderId();
    return {
      provider: paymentProvider,
      paymentProvider,
      smsProvider,
      demoMode: process.env.DEMO_MODE === 'true',
      simulated: true,
      notice: 'SIMULATED PAYMENT — NO REAL MONEY MOVES',
      messaging: {
        email: process.env.EMAIL_PROVIDER ?? (process.env.DEMO_MODE === 'true' ? 'demo' : 'env'),
        sms: smsProvider,
      },
    };
  }

  async listRequests(organizationId: string, status?: string) {
    const rows = await this.db
      .select()
      .from(paymentRequests)
      .where(
        status
          ? and(eq(paymentRequests.organizationId, organizationId), eq(paymentRequests.status, status))
          : eq(paymentRequests.organizationId, organizationId),
      )
      .orderBy(desc(paymentRequests.createdAt));
    return rows.map((row) => this.safeRequest(row));
  }

  listEvents(organizationId: string) {
    return this.db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.organizationId, organizationId))
      .orderBy(desc(integrationEvents.createdAt));
  }

  listSmsDeliveries(organizationId: string) {
    return this.db
      .select()
      .from(smsDeliveries)
      .where(eq(smsDeliveries.organizationId, organizationId))
      .orderBy(desc(smsDeliveries.createdAt));
  }

  /** Posted invoices with an outstanding balance, for safe simulator scenario selection. */
  async collectibleInvoices(organizationId: string) {
    const invoices = await this.db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.organizationId, organizationId), eq(salesInvoices.status, 'POSTED')));
    const receipts = await this.db
      .select({ id: customerReceipts.id })
      .from(customerReceipts)
      .where(and(eq(customerReceipts.organizationId, organizationId), eq(customerReceipts.status, 'POSTED')));
    const allocations = receipts.length
      ? await this.db
          .select()
          .from(receiptAllocations)
          .where(inArray(receiptAllocations.receiptId, receipts.map((row) => row.id)))
      : [];
    return invoices
      .map((invoice) => {
        const allocated = allocations
          .filter((row) => row.invoiceId === invoice.id)
          .reduce((sum, row) => addQuantities(sum, row.amount), '0');
        return {
          id: invoice.id,
          number: invoice.number,
          total: invoice.total,
          currency: invoice.currency ?? 'BDT',
          outstanding: subtractQuantities(invoice.total, allocated),
        };
      })
      .filter((invoice) => invoice.outstanding !== '0.000000' && !invoice.outstanding.startsWith('-'));
  }

  async createRequest(organizationId: string, dto: CreatePaymentRequestDto, actor: RequestUser) {
    if (resolvePaymentProviderId() === 'paystation_sim') {
      return this.createPaystationRequest(organizationId, dto, actor);
    }
    const scenario = dto.scenario ?? 'success';
    if (!SCENARIOS.includes(scenario as (typeof SCENARIOS)[number])) {
      throw new BadRequestException('Unsupported scenario');
    }
    if (addQuantities(dto.amount, '0') === '0.000000') {
      throw new BadRequestException('Amount must be positive');
    }
    const idempotencyKey = dto.idempotencyKey ?? `idem_${randomUUID()}`;

    const created = await this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(paymentRequests)
        .where(
          and(
            eq(paymentRequests.organizationId, organizationId),
            eq(paymentRequests.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      if (existing) {
        if (
          existing.invoiceId !== dto.invoiceId ||
          addQuantities(existing.amount, '0') !== addQuantities(dto.amount, '0') ||
          existing.currency !== dto.currency
        ) {
          throw new ConflictException('Idempotency key already used for different payment details');
        }
        return { request: existing, createdNow: false, scenario };
      }

      const [invoice] = await tx
        .select()
        .from(salesInvoices)
        .where(and(eq(salesInvoices.id, dto.invoiceId), eq(salesInvoices.organizationId, organizationId)))
        .limit(1);
      if (!invoice || invoice.status !== 'POSTED') {
        throw new BadRequestException('Invoice is not posted for this organization');
      }
      if (invoice.currency !== dto.currency) throw new BadRequestException('Currency does not match invoice');

      const applied = await tx
        .select({ amount: receiptAllocations.amount })
        .from(receiptAllocations)
        .innerJoin(customerReceipts, eq(receiptAllocations.receiptId, customerReceipts.id))
        .where(
          and(
            eq(customerReceipts.organizationId, organizationId),
            eq(customerReceipts.status, 'POSTED'),
            eq(receiptAllocations.invoiceId, invoice.id),
          ),
        );
      const allocated = applied.reduce((sum, row) => addQuantities(sum, row.amount), '0');
      const outstanding = subtractQuantities(invoice.total, allocated);
      if (subtractQuantities(outstanding, dto.amount).startsWith('-')) {
        throw new BadRequestException('Amount exceeds invoice outstanding balance');
      }

      const status =
        scenario === 'pending'
          ? 'AWAITING_CONFIRMATION'
          : scenario === 'timeout'
            ? 'TIMED_OUT'
            : 'PENDING';
      const [request] = await tx
        .insert(paymentRequests)
        .values({
          organizationId,
          invoiceId: invoice.id,
          amount: dto.amount,
          currency: dto.currency,
          status,
          scenario,
          provider: 'mock_payment',
          providerReference: `mockpay_${randomUUID()}`,
          idempotencyKey,
          createdBy: actor.userId,
          meta: { simulated: 'true', provider: 'mock_payment' },
        })
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'integrations.payment_request_created',
        entityType: 'payment_request',
        entityId: request.id,
        summary: `Created simulated payment request ${request.providerReference}`,
      });
      return { request, createdNow: true, scenario };
    });

    // Scenario callbacks are processed after the creation transaction commits.
    if (created.createdNow && (created.scenario === 'success' || created.scenario === 'failure')) {
      await this.dispatchScenarioCallback(
        organizationId,
        created.request,
        created.scenario === 'success' ? 'payment.succeeded' : 'payment.failed',
        actor,
      );
    }
    return this.getRequest(organizationId, created.request.id);
  }

  private async createPaystationRequest(
    organizationId: string,
    dto: CreatePaymentRequestDto,
    actor: RequestUser,
  ) {
    const scenario = dto.scenario ?? 'hosted';
    if (scenario !== 'hosted') {
      throw new BadRequestException('PayStation simulator uses hosted checkout (scenario hosted)');
    }
    if (addQuantities(dto.amount, '0') === '0.000000') {
      throw new BadRequestException('Amount must be positive');
    }
    const idempotencyKey = dto.idempotencyKey ?? `idem_${randomUUID()}`;
    const [existing] = await this.db
      .select()
      .from(paymentRequests)
      .where(
        and(
          eq(paymentRequests.organizationId, organizationId),
          eq(paymentRequests.idempotencyKey, idempotencyKey),
        ),
      )
      .limit(1);
    if (existing) {
      if (
        existing.invoiceId !== dto.invoiceId ||
        addQuantities(existing.amount, '0') !== addQuantities(dto.amount, '0') ||
        existing.currency !== dto.currency
      ) {
        throw new ConflictException('Idempotency key already used for different payment details');
      }
      return this.safeRequest(existing);
    }

    await this.assertPayableInvoice(organizationId, dto);
    const [invoice] = await this.db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.id, dto.invoiceId), eq(salesInvoices.organizationId, organizationId)))
      .limit(1);
    if (!invoice) throw new BadRequestException('Invoice is not posted for this organization');
    const [customer] = await this.db
      .select({ name: customers.name, contacts: customers.contacts })
      .from(customers)
      .where(and(eq(customers.id, invoice.customerId), eq(customers.organizationId, organizationId)))
      .limit(1);
    const contact = Array.isArray(customer?.contacts)
      ? customer.contacts.find((entry) => entry.phone || entry.email)
      : undefined;

    const config = resolvePaystationConfig();
    const callbackToken = generateSessionToken();
    const providerReference = `PS-${randomUUID()}`;
    let checkoutUrl: string | null = null;
    let failureStatus: 'FAILED' | 'TIMED_OUT' | null = null;
    let failureMessage: string | null = null;
    try {
      const initiated = await initiatePaystationPayment(config, {
        invoiceNumber: providerReference,
        amount: dto.amount,
        currency: dto.currency,
        customerName: customer?.name ?? 'Demo Customer',
        customerPhone: normalizeBdPhone(
          contact?.phone ?? process.env.DEMO_SMS_RECIPIENT ?? '01700000123',
        ),
        customerEmail: contact?.email ?? 'demo@example.com',
        callbackUrl: paystationCallbackUrl(config, callbackToken),
      });
      checkoutUrl = initiated.paymentUrl;
    } catch (error) {
      if (error instanceof PaymentProviderError) {
        failureStatus = error.timedOut ? 'TIMED_OUT' : 'FAILED';
        failureMessage = error.message;
      } else {
        failureStatus = 'FAILED';
        failureMessage = 'PayStation simulator request failed';
      }
    }

    try {
      return await this.db.transaction(async (tx) => {
        const [raced] = await tx
          .select()
          .from(paymentRequests)
          .where(
            and(
              eq(paymentRequests.organizationId, organizationId),
              eq(paymentRequests.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);
        if (raced) return this.safeRequest(raced);
        const [request] = await tx
          .insert(paymentRequests)
          .values({
            organizationId,
            invoiceId: dto.invoiceId,
            amount: dto.amount,
            currency: dto.currency,
            status: failureStatus ?? 'PENDING',
            scenario: 'hosted',
            provider: 'paystation_sim',
            providerReference,
            checkoutUrl,
            callbackTokenHash: hashToken(callbackToken),
            idempotencyKey,
            createdBy: actor.userId,
            failedAt: failureStatus ? new Date() : null,
            meta: {
              simulated: 'true',
              provider: 'paystation_sim',
              ...(failureMessage ? { error: failureMessage } : {}),
            },
          })
          .returning();
        await tx.insert(auditLogs).values({
          organizationId,
          actorId: actor.userId,
          action: 'integrations.payment_request_created',
          entityType: 'payment_request',
          entityId: request.id,
          summary: failureMessage
            ? `Simulated PayStation request ${request.providerReference} ended ${request.status}`
            : `Created simulated PayStation checkout ${request.providerReference}`,
        });
        return this.safeRequest(request);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const [raced] = await this.db
          .select()
          .from(paymentRequests)
          .where(
            and(
              eq(paymentRequests.organizationId, organizationId),
              eq(paymentRequests.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);
        if (raced) return this.safeRequest(raced);
      }
      throw error;
    }
  }

  /** Never expose the stored callback-token hash through API responses. */
  private safeRequest<T extends { callbackTokenHash: string | null }>(
    request: T,
  ): Omit<T, 'callbackTokenHash'> {
    const { callbackTokenHash: _callbackTokenHash, ...safe } = request;
    return safe;
  }

  private async assertPayableInvoice(
    organizationId: string,
    dto: Pick<CreatePaymentRequestDto, 'invoiceId' | 'amount' | 'currency'>,
  ) {
    const [invoice] = await this.db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.id, dto.invoiceId), eq(salesInvoices.organizationId, organizationId)))
      .limit(1);
    if (!invoice || invoice.status !== 'POSTED') {
      throw new BadRequestException('Invoice is not posted for this organization');
    }
    if (invoice.currency !== dto.currency) throw new BadRequestException('Currency does not match invoice');
    const applied = await this.db
      .select({ amount: receiptAllocations.amount })
      .from(receiptAllocations)
      .innerJoin(customerReceipts, eq(receiptAllocations.receiptId, customerReceipts.id))
      .where(
        and(
          eq(customerReceipts.organizationId, organizationId),
          eq(customerReceipts.status, 'POSTED'),
          eq(receiptAllocations.invoiceId, invoice.id),
        ),
      );
    const allocated = applied.reduce((sum, row) => addQuantities(sum, row.amount), '0');
    const outstanding = subtractQuantities(invoice.total, allocated);
    if (subtractQuantities(outstanding, dto.amount).startsWith('-')) {
      throw new BadRequestException('Amount exceeds invoice outstanding balance');
    }
  }

  async getRequest(organizationId: string, id: string) {
    const [request] = await this.db
      .select()
      .from(paymentRequests)
      .where(and(eq(paymentRequests.id, id), eq(paymentRequests.organizationId, organizationId)))
      .limit(1);
    if (!request) throw new NotFoundException('Payment request not found');
    return this.safeRequest(request);
  }

  async confirmRequest(organizationId: string, id: string, actor: RequestUser) {
    const request = await this.getRequest(organizationId, id);
    if (request.provider !== 'mock_payment') {
      throw new BadRequestException('Only in-process mock requests support manual confirmation');
    }
    if (request.status !== 'AWAITING_CONFIRMATION') {
      throw new BadRequestException('Only pending-confirmation requests can be confirmed');
    }
    return this.dispatchScenarioCallback(organizationId, request, 'payment.succeeded', actor);
  }

  async replayEvent(organizationId: string, id: string, actor: RequestUser) {
    const [event] = await this.db
      .select()
      .from(integrationEvents)
      .where(and(eq(integrationEvents.id, id), eq(integrationEvents.organizationId, organizationId)))
      .limit(1);
    if (!event) throw new NotFoundException('Integration event not found');
    if (event.provider !== 'mock_payment') {
      throw new BadRequestException('Only mock-provider events support manual replay');
    }
    if (event.processingStatus === 'ACCEPTED') {
      throw new BadRequestException('Accepted events are already processed');
    }
    if (!event.signatureValid) {
      throw new BadRequestException('Events with an invalid signature cannot be replayed');
    }
    const fields: CallbackFields = {
      eventId: `evt_replay_${randomUUID()}`,
      providerReference: event.providerReference,
      eventType: event.eventType as CallbackFields['eventType'],
      amount: event.payload.amount ?? '',
      currency: event.payload.currency ?? '',
    };
    if (!fields.amount || !fields.currency) {
      throw new BadRequestException('Event payload is not replayable');
    }
    return this.processCallback(
      organizationId,
      { ...fields, signature: signCallback(fields, this.secret()) },
      actor,
    );
  }

  async processCallback(organizationId: string, dto: CallbackDto, actor: RequestUser) {
    const fields: CallbackFields = {
      eventId: dto.eventId,
      providerReference: dto.providerReference,
      eventType: dto.eventType,
      amount: dto.amount,
      currency: dto.currency,
    };
    const payload = sanitizePayload(dto as unknown as Record<string, unknown>);
    const [previous] = await this.db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.eventId, fields.eventId))
      .limit(1);
    if (previous) {
      return {
        event: previous,
        duplicate: true,
        message: 'Duplicate event ignored; no financial effect',
      };
    }

    const signatureValid = verifyCallbackSignature(fields, dto.signature, this.secret());
    if (!signatureValid) {
      await this.db
        .insert(integrationEvents)
        .values({
          organizationId,
          eventId: fields.eventId,
          providerReference: fields.providerReference,
          eventType: fields.eventType,
          signatureValid: false,
          processingStatus: 'REJECTED_INVALID_SIGNATURE',
          attempts: 1,
          payload,
          result: 'Invalid webhook signature',
        })
        .returning();
      throw new UnauthorizedException('Invalid webhook signature');
    }

    let result: { event: typeof integrationEvents.$inferSelect; duplicate: boolean; message: string };
    try {
      result = await this.db.transaction(async (tx) => {
        const [request] = await tx
          .select()
          .from(paymentRequests)
          .where(
            and(
              eq(paymentRequests.organizationId, organizationId),
              eq(paymentRequests.providerReference, fields.providerReference),
            ),
          )
          .for('update')
          .limit(1);
        if (!request) {
          return this.recordEvent(
            tx,
            organizationId,
            fields,
            payload,
            'REJECTED_UNKNOWN_REFERENCE',
            'Unknown provider reference',
          );
        }
        if (request.amount !== fields.amount || request.currency !== fields.currency) {
          return this.recordEvent(
            tx,
            organizationId,
            fields,
            payload,
            'REJECTED_MISMATCH',
            'Amount or currency mismatch',
          );
        }

        if (fields.eventType === 'payment.failed') {
          if (!['PENDING', 'AWAITING_CONFIRMATION'].includes(request.status)) {
            return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Request already finalized');
          }
          await tx
            .update(paymentRequests)
            .set({ status: 'FAILED', failedAt: new Date(), updatedAt: new Date() })
            .where(eq(paymentRequests.id, request.id));
          return this.recordEvent(tx, organizationId, fields, payload, 'ACCEPTED', 'Payment failed; invoice not settled');
        }

        if (request.status === 'SUCCEEDED') {
          return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Request already settled');
        }
        if (!['PENDING', 'AWAITING_CONFIRMATION'].includes(request.status)) {
          return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Request is not confirmable');
        }

        const [invoice] = await tx
          .select()
          .from(salesInvoices)
          .where(and(eq(salesInvoices.id, request.invoiceId), eq(salesInvoices.organizationId, organizationId)))
          .limit(1);
        if (!invoice || invoice.status !== 'POSTED') {
          return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Invoice is not posted');
        }
        const applied = await tx
          .select({ amount: receiptAllocations.amount })
          .from(receiptAllocations)
          .innerJoin(customerReceipts, eq(receiptAllocations.receiptId, customerReceipts.id))
          .where(
            and(
              eq(customerReceipts.organizationId, organizationId),
              eq(customerReceipts.status, 'POSTED'),
              eq(receiptAllocations.invoiceId, invoice.id),
            ),
          );
        const allocated = applied.reduce((sum, row) => addQuantities(sum, row.amount), '0');
        const outstanding = subtractQuantities(invoice.total, allocated);
        if (subtractQuantities(outstanding, request.amount).startsWith('-')) {
          return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Invoice already settled');
        }
        const accountMap = await financeAccountMap(tx, organizationId);
        if (!accountMap.cash || !accountMap.ar) {
          return this.recordEvent(tx, organizationId, fields, payload, 'REJECTED_STATE', 'Cash and AR accounts not configured');
        }
        await this.settleRequestTx(tx, organizationId, request, invoice, actor, 'mock_payment_request');
        return this.recordEvent(tx, organizationId, fields, payload, 'ACCEPTED', 'Payment settled exactly once');
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const [existing] = await this.db
          .select()
          .from(integrationEvents)
          .where(eq(integrationEvents.eventId, fields.eventId))
          .limit(1);
        if (existing) {
          return { event: existing, duplicate: true, message: 'Duplicate event ignored; no financial effect' };
        }
      }
      throw error;
    }

    if (
      result.event.processingStatus === 'ACCEPTED' &&
      result.event.eventType === 'payment.succeeded'
    ) {
      await this.sendSmsForSettledRequest(organizationId, result.event.providerReference).catch(() => undefined);
    }
    return result;
  }

  async handlePaystationWebhook(token: string | undefined, body: Record<string, unknown> | undefined) {
    if (!token) throw new UnauthorizedException('Invalid callback token');
    const tokenHash = hashToken(token);
    const [request] = await this.db
      .select()
      .from(paymentRequests)
      .where(
        and(
          eq(paymentRequests.callbackTokenHash, tokenHash),
          eq(paymentRequests.provider, 'paystation_sim'),
        ),
      )
      .limit(1);
    if (!request) throw new UnauthorizedException('Invalid callback token');

    const safeBody = body && typeof body === 'object' ? body : {};
    const ipn = extractPaystationIpn(safeBody);
    const payload = sanitizePaystationPayload(safeBody);
    if (!ipn.trxId) {
      const eventId = `paystation:${request.providerReference}:invalid`;
      const [event] = await this.db
        .insert(integrationEvents)
        .values({
          organizationId: request.organizationId,
          eventId,
          provider: 'paystation_sim',
          providerReference: request.providerReference,
          eventType: 'payment.succeeded',
          signatureValid: true,
          processingStatus: 'REJECTED_STATE',
          attempts: 1,
          payload,
          result: 'Missing provider transaction id',
        })
        .onConflictDoNothing()
        .returning();
      return { ok: true, duplicate: !event, message: event?.result ?? 'Duplicate callback ignored; no financial effect' };
    }

    const eventId = `paystation:${ipn.trxId}`;
    const [previous] = await this.db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.eventId, eventId))
      .limit(1);
    if (previous) {
      return {
        ok: true,
        duplicate: true,
        message: 'Duplicate callback ignored; no financial effect',
        event: previous,
      };
    }

    let status;
    try {
      status = await fetchPaystationStatus(resolvePaystationConfig(), ipn.trxId);
    } catch (error) {
      if (error instanceof PaymentProviderError) {
        throw new ServiceUnavailableException('Payment provider verification is temporarily unavailable');
      }
      throw error;
    }
    if (status.state === 'PENDING') {
      throw new ServiceUnavailableException('Payment provider has not confirmed the transaction yet');
    }

    let result: {
      event: typeof integrationEvents.$inferSelect;
      duplicate: boolean;
      message: string;
      settled?: boolean;
    };
    try {
      result = await this.db.transaction(async (tx) => {
        const [lockedRequest] = await tx
          .select()
          .from(paymentRequests)
          .where(
            and(
              eq(paymentRequests.id, request.id),
              eq(paymentRequests.organizationId, request.organizationId),
            ),
          )
          .for('update')
          .limit(1);
        if (!lockedRequest) throw new NotFoundException('Payment request not found');
        const [existingEvent] = await tx
          .select()
          .from(integrationEvents)
          .where(eq(integrationEvents.eventId, eventId))
          .limit(1);
        if (existingEvent) {
          return {
            event: existingEvent,
            duplicate: true,
            message: 'Duplicate callback ignored; no financial effect',
          };
        }

        const invoiceMatches =
          (!ipn.invoiceNumber || ipn.invoiceNumber === lockedRequest.providerReference) &&
          (!status.invoiceNumber || status.invoiceNumber === lockedRequest.providerReference);
        const trxMatches = !status.trxId || status.trxId === ipn.trxId;
        const verifiedAmount = status.amount ?? ipn.amount;
        const verifiedCurrency = status.currency ?? ipn.currency;
        const amountMatches =
          Boolean(verifiedAmount) &&
          addQuantities(verifiedAmount!, '0') === addQuantities(lockedRequest.amount, '0');
        const currencyMatches =
          !verifiedCurrency || verifiedCurrency.toUpperCase() === lockedRequest.currency.toUpperCase();

        if (!invoiceMatches || !trxMatches || !amountMatches || !currencyMatches) {
          await tx
            .update(paymentRequests)
            .set({ providerTrxId: ipn.trxId, updatedAt: new Date() })
            .where(eq(paymentRequests.id, lockedRequest.id));
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_MISMATCH',
            'Provider verification did not match the payment request',
          );
        }

        if (status.state === 'FAILED') {
          if (['PENDING', 'AWAITING_CONFIRMATION'].includes(lockedRequest.status)) {
            await tx
              .update(paymentRequests)
              .set({
                status: 'FAILED',
                providerTrxId: ipn.trxId,
                failedAt: new Date(),
                updatedAt: new Date(),
              })
              .where(eq(paymentRequests.id, lockedRequest.id));
          }
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Provider reported failure; invoice not settled',
            'payment.failed',
          );
        }
        if (status.state !== 'SUCCESS') {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Provider status could not be confirmed',
          );
        }
        if (lockedRequest.status === 'SUCCEEDED') {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Request already settled',
          );
        }
        if (!['PENDING', 'AWAITING_CONFIRMATION'].includes(lockedRequest.status)) {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Request is not confirmable',
          );
        }

        const [invoice] = await tx
          .select()
          .from(salesInvoices)
          .where(
            and(
              eq(salesInvoices.id, lockedRequest.invoiceId),
              eq(salesInvoices.organizationId, lockedRequest.organizationId),
            ),
          )
          .limit(1);
        if (!invoice || invoice.status !== 'POSTED') {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Invoice is not posted',
          );
        }
        const applied = await tx
          .select({ amount: receiptAllocations.amount })
          .from(receiptAllocations)
          .innerJoin(customerReceipts, eq(receiptAllocations.receiptId, customerReceipts.id))
          .where(
            and(
              eq(customerReceipts.organizationId, lockedRequest.organizationId),
              eq(customerReceipts.status, 'POSTED'),
              eq(receiptAllocations.invoiceId, invoice.id),
            ),
          );
        const allocated = applied.reduce((sum, row) => addQuantities(sum, row.amount), '0');
        const outstanding = subtractQuantities(invoice.total, allocated);
        if (subtractQuantities(outstanding, lockedRequest.amount).startsWith('-')) {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Invoice already settled',
          );
        }
        const accountMap = await financeAccountMap(tx, lockedRequest.organizationId);
        if (!accountMap.cash || !accountMap.ar) {
          return this.recordPaystationEvent(
            tx,
            lockedRequest,
            eventId,
            payload,
            'REJECTED_STATE',
            'Cash and AR accounts not configured',
          );
        }
        const actor = await this.systemActorForOrganization(
          tx,
          lockedRequest.organizationId,
          lockedRequest.createdBy,
        );
        await this.settleRequestTx(
          tx,
          lockedRequest.organizationId,
          lockedRequest,
          invoice,
          actor,
          'paystation_payment_request',
          ipn.trxId,
        );
        const eventResult = await this.recordPaystationEvent(
          tx,
          lockedRequest,
          eventId,
          payload,
          'ACCEPTED',
          'Payment verified via status v2 and settled exactly once',
        );
        return { ...eventResult, settled: true };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const [existing] = await this.db
          .select()
          .from(integrationEvents)
          .where(eq(integrationEvents.eventId, eventId))
          .limit(1);
        if (existing) {
          return {
            ok: true,
            duplicate: true,
            message: 'Duplicate callback ignored; no financial effect',
            event: existing,
          };
        }
      }
      throw error;
    }

    if (result.settled) {
      await this.sendSmsForSettledRequest(request.organizationId, request.providerReference).catch(() => undefined);
    }
    return {
      ok: true,
      duplicate: result.duplicate,
      message: result.message,
      event: result.event,
    };
  }

  private async settleRequestTx(
    tx: DbTransaction,
    organizationId: string,
    request: typeof paymentRequests.$inferSelect,
    invoice: typeof salesInvoices.$inferSelect,
    actor: RequestUser,
    sourceType: string,
    providerTrxId?: string,
  ) {
    const accountMap = await financeAccountMap(tx, organizationId);
    if (!accountMap.cash || !accountMap.ar) {
      throw new BadRequestException('Cash and AR accounts must be configured');
    }
    const { baseAmount } = await resolveBaseAmount(tx, organizationId, request.amount, request.currency);
    const postingDate = new Date().toISOString().slice(0, 10);
    const journal = await this.journals.createInTx(
      tx,
      organizationId,
      {
        postingDate,
        description: `Simulated payment ${request.providerReference}`,
        sourceType,
        sourceId: request.id,
        lines: [
          { accountId: accountMap.cash, debit: baseAmount, credit: '0' },
          { accountId: accountMap.ar, debit: '0', credit: baseAmount },
        ],
      },
      actor,
    );
    await this.journals.postInTx(tx, organizationId, journal.id, actor);
    const number = await nextDocumentNumber(tx, organizationId, 'customer_receipt', 'RCP');
    const [receipt] = await tx
      .insert(customerReceipts)
      .values({
        organizationId,
        number,
        customerId: invoice.customerId,
        receiptDate: new Date(postingDate),
        amount: request.amount,
        currency: request.currency,
        baseAmount,
        cashAccountId: accountMap.cash,
        unallocatedAmount: '0.000000',
        status: 'POSTED',
        journalId: journal.id,
      })
      .returning();
    await tx.insert(receiptAllocations).values({
      receiptId: receipt.id,
      invoiceId: invoice.id,
      amount: request.amount,
    });
    await tx
      .update(paymentRequests)
      .set({
        status: 'SUCCEEDED',
        receiptId: receipt.id,
        journalId: journal.id,
        providerTrxId: providerTrxId ?? request.providerTrxId,
        succeededAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(paymentRequests.id, request.id));
    await tx.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'integrations.payment_settled',
      entityType: 'payment_request',
      entityId: request.id,
      summary: `Simulated payment settled invoice ${invoice.number} via receipt ${receipt.number}`,
    });
    return { receipt, journal };
  }

  private async systemActorForOrganization(
    tx: DbTransaction,
    organizationId: string,
    preferredUserId: string | null,
  ): Promise<RequestUser> {
    let userId = preferredUserId;
    if (!userId) {
      const [membership] = await tx
        .select({ userId: memberships.userId })
        .from(memberships)
        .where(eq(memberships.organizationId, organizationId))
        .limit(1);
      userId = membership?.userId ?? null;
    }
    if (!userId) throw new BadRequestException('Demo workspace has no audit actor');
    return {
      userId,
      email: 'system@demo.invalid',
      sessionId: '00000000-0000-4000-8000-000000000000',
      activeOrganizationId: organizationId,
      membershipId: null,
      branchId: null,
      mustChangePassword: false,
      permissions: [],
    };
  }

  private async sendSmsForSettledRequest(organizationId: string, providerReference: string) {
    const provider = resolveSmsProviderId();
    if (provider === 'none') return;
    const [request] = await this.db
      .select()
      .from(paymentRequests)
      .where(
        and(
          eq(paymentRequests.organizationId, organizationId),
          eq(paymentRequests.providerReference, providerReference),
        ),
      )
      .limit(1);
    if (!request) return;
    const [invoice] = await this.db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.id, request.invoiceId), eq(salesInvoices.organizationId, organizationId)))
      .limit(1);
    if (!invoice) return;
    await this.sendPaymentReceiptSms(organizationId, request, invoice);
  }

  private async sendPaymentReceiptSms(
    organizationId: string,
    request: typeof paymentRequests.$inferSelect,
    invoice: typeof salesInvoices.$inferSelect,
  ) {
    const provider = resolveSmsProviderId();
    if (provider === 'none') return null;
    const idempotencyKey = `payment_receipt:${request.id}`;
    const [existing] = await this.db
      .select()
      .from(smsDeliveries)
      .where(
        and(
          eq(smsDeliveries.organizationId, organizationId),
          eq(smsDeliveries.idempotencyKey, idempotencyKey),
        ),
      )
      .limit(1);
    if (existing) return existing;

    const [customer] = await this.db
      .select({ contacts: customers.contacts })
      .from(customers)
      .where(and(eq(customers.id, invoice.customerId), eq(customers.organizationId, organizationId)))
      .limit(1);
    const contact = Array.isArray(customer?.contacts)
      ? customer.contacts.find((entry) => entry.phone)
      : undefined;
    const recipient = normalizeBdPhone(
      contact?.phone ?? process.env.DEMO_SMS_RECIPIENT ?? '01700000123',
    );
    const message = `ForgeERP simulated receipt: invoice ${invoice.number} paid ${request.amount} ${request.currency}. No real money or real SMS.`;
    let delivery: typeof smsDeliveries.$inferSelect;
    try {
      [delivery] = await this.db
        .insert(smsDeliveries)
        .values({
          organizationId,
          provider: provider === 'mock' ? 'mock_sms' : 'gotisms_sim',
          invoiceId: invoice.id,
          paymentRequestId: request.id,
          recipient: maskPhone(recipient),
          template: 'payment_receipt',
          message,
          status: 'PENDING',
          idempotencyKey,
        })
        .returning();
    } catch (error) {
      if (isUniqueViolation(error)) {
        const [raced] = await this.db
          .select()
          .from(smsDeliveries)
          .where(
            and(
              eq(smsDeliveries.organizationId, organizationId),
              eq(smsDeliveries.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);
        return raced ?? null;
      }
      throw error;
    }

    try {
      let result: SmsSendResult;
      if (provider === 'mock') {
        result = {
          accepted: 1,
          rejected: 0,
          batchId: `mock_sms_${request.id.slice(0, 8)}`,
          results: [{ msisdn: maskPhone(recipient), status: 'sent' }],
        };
      } else {
        result = await sendGotismsSms(resolveGotismsConfig(), {
          recipients: [recipient],
          message,
          title: 'ForgeERP simulated receipt',
          idempotencyKey,
        });
      }
      const [updated] = await this.db
        .update(smsDeliveries)
        .set({
          status: 'SENT',
          providerReference: result.batchId ?? null,
          attempts: 1,
          lastError: null,
          responseMeta: {
            accepted: String(result.accepted),
            rejected: String(result.rejected),
            ...(result.chargedMinor ? { chargedMinor: result.chargedMinor } : {}),
            ...(result.results[0]?.status ? { recipientStatus: result.results[0].status } : {}),
          },
          updatedAt: new Date(),
        })
        .where(eq(smsDeliveries.id, delivery.id))
        .returning();
      return updated;
    } catch (error) {
      const safeError = error instanceof SmsProviderError ? error.message : 'Simulated SMS provider unavailable';
      const [failed] = await this.db
        .update(smsDeliveries)
        .set({
          status: 'FAILED',
          attempts: 1,
          lastError: safeError,
          updatedAt: new Date(),
        })
        .where(eq(smsDeliveries.id, delivery.id))
        .returning();
      return failed;
    }
  }

  private secret() {
    return process.env.WEBHOOK_SIGNING_SECRET ?? 'local-demo-webhook-signing-secret';
  }

  private async dispatchScenarioCallback(
    organizationId: string,
    request: Pick<typeof paymentRequests.$inferSelect, 'providerReference' | 'amount' | 'currency'>,
    eventType: 'payment.succeeded' | 'payment.failed',
    actor: RequestUser,
  ) {
    const fields: CallbackFields = {
      eventId: `evt_${randomUUID()}`,
      providerReference: request.providerReference,
      eventType,
      amount: request.amount,
      currency: request.currency,
    };
    return this.processCallback(
      organizationId,
      { ...fields, signature: signCallback(fields, this.secret()) },
      actor,
    );
  }

  private async recordEvent(
    tx: DbTransaction,
    organizationId: string,
    fields: CallbackFields,
    payload: Record<string, string>,
    processingStatus: string,
    result: string,
  ) {
    const [event] = await tx
      .insert(integrationEvents)
      .values({
        organizationId,
        eventId: fields.eventId,
        providerReference: fields.providerReference,
        eventType: fields.eventType,
        signatureValid: true,
        processingStatus,
        attempts: 1,
        payload,
        result,
      })
      .returning();
    return { event, duplicate: false, message: result };
  }

  private async recordPaystationEvent(
    tx: DbTransaction,
    request: typeof paymentRequests.$inferSelect,
    eventId: string,
    payload: Record<string, string>,
    processingStatus: string,
    result: string,
    eventType = 'payment.succeeded',
  ) {
    const [event] = await tx
      .insert(integrationEvents)
      .values({
        organizationId: request.organizationId,
        eventId,
        provider: 'paystation_sim',
        providerReference: request.providerReference,
        eventType,
        signatureValid: true,
        processingStatus,
        attempts: 1,
        payload,
        result,
      })
      .returning();
    return { event, duplicate: false, message: result };
  }
}
