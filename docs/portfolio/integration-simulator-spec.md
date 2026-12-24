# Integration Simulator — Contract, State Machine and Tests (P4-01)

> **Status:** Approved implementation contract for the Portfolio Program; extended by INTEG-002 for the free-tier cloud profile (2026-12-24).  
> **Scope:** Simulated payment gateway integration attached to posted customer invoices, plus a restricted Integration Lab inspector. Local/CI default is the in-process `mock_payment` provider; the cloud profile adds ESS external mock simulators (`paystation_sim`, `gotisms_sim`).  
> **Architecture fit:** One NestJS module (`integrations`) inside the existing modular monolith; `Controller → Service → Drizzle`; no new external service, queue, framework or provider SDK.  
> **SMS simulation:** The original P4-01 audit found no SMS provider or workflow, so general SMS features remain out of scope. Under the owner-directed cloud profile (INTEG-002, ADR 0005), a narrow fictional payment-receipt SMS is sent to the ESS GotiSMS simulator after invoice settlement and recorded in `sms_deliveries` for the Integration Lab; no real SMS is sent. Email keeps its `local`/`smtp`/`demo` boundary; cloud demo may use explicit Brevo SMTP while `@demo.invalid`/`invalid.local` recipients are always simulated locally.

---

## 1. Provider boundary and tenancy

- Provider ids: `mock_payment` (local/CI in-process deterministic simulator) and `paystation_sim` (cloud-profile hosted checkout via ESS PayStation simulator, verified with status v2). Real provider names are rejected.
- Production config validation (`validateConfig`) requires `DEMO_MODE=true`, an explicit public `https://` `WEB_ORIGIN`, a strong `WEBHOOK_SIGNING_SECRET` (>= 24 chars) and `REDIS_URL` when the worker is enabled. In demo mode only `mock_payment`/`paystation_sim` and `none`/`mock`/`gotisms_sim` are allowed; explicit `EMAIL_PROVIDER=smtp` (Brevo) is permitted in the cloud profile while simulated recipients stay local.
- Every endpoint uses `AuthGuard` + `PermissionGuard`, and organization is derived strictly from the authenticated session (`requireOrganizationId`). Client-supplied `organizationId` is never trusted.
- Permissions: `finance.view` to inspect requests/events; `finance.post` to create payment requests, trigger delayed confirmations and replay eligible events. No new permission strings.

---

## 2. Persisted model (migration 0028)

### `payment_requests`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | Internal payment request ID |
| `organization_id` | uuid FK → organizations | Tenant scope |
| `invoice_id` | uuid FK → sales_invoices | Source invoice |
| `amount`, `currency` | `numeric(18,6)`, `varchar(3)` | Exact decimal amount and explicit currency |
| `status` | text + CHECK | `PENDING`, `AWAITING_CONFIRMATION`, `SUCCEEDED`, `FAILED`, `TIMED_OUT` |
| `scenario` | text + CHECK | `success`, `pending`, `failure`, `timeout` |
| `provider_reference` | text UNIQUE | `mockpay_<uuid>` |
| `idempotency_key` | text | Unique with `(organization_id, idempotency_key)` |
| `receipt_id`, `journal_id` | uuid | Set only on successful settlement, traceable to finance records |
| `meta` | jsonb | Sanitized scenario metadata only — never secrets or card data |
| `created_at`, `updated_at`, `succeeded_at`, `failed_at` | timestamptz | Status timestamps |

### `integration_events`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `organization_id` | uuid FK → organizations | Tenant scope |
| `event_id` | text UNIQUE | Duplicate/replay protection |
| `provider` | text | `mock_payment` |
| `provider_reference` | text | Relates to `payment_requests` |
| `event_type` | text | `payment.succeeded`, `payment.failed` |
| `signature_valid` | boolean | Server-verified HMAC outcome |
| `processing_status` | text + CHECK | `ACCEPTED`, `DUPLICATE_IGNORED`, `REJECTED_INVALID_SIGNATURE`, `REJECTED_UNKNOWN_REFERENCE`, `REJECTED_STATE`, `REJECTED_MISMATCH` |
| `attempts` | integer | Processing attempts |
| `payload` | jsonb | Sanitized event fields only |
| `result` | text | Short human-readable outcome |
| `created_at`, `processed_at` | timestamptz | |

---

## 3. REST API (`/api/v1/integrations`)

> **Cloud-profile additions (migration 0034 / INTEG-002):** `POST /integrations/webhooks/paystation?token=...` is a public token-protected PayStation IPN endpoint; `GET /integrations/sms` lists `sms_deliveries`; `payment_requests` adds `provider`, `provider_trx_id`, `checkout_url`, `callback_token_hash` (never returned by the API) and `created_by`; `scenario` also accepts `hosted`. See `INTEG-002`.

| Method & path | Permission | Behavior |
|---|---|---|
| `GET /integrations/providers` | `finance.view` | Reports active payment/SMS providers, `demoMode`, simulated-only warning |
| `GET /integrations/invoices` | `finance.view` | Lists posted invoices with exact decimal outstanding balance for safe scenario selection |
| `GET /integrations/payment-requests` | `finance.view` | Lists current organization's requests with status filter |
| `POST /integrations/payment-requests` | `finance.post` | Creates request; body `{ invoiceId, amount, currency, scenario?, idempotencyKey }` |
| `GET /integrations/events` | `finance.view` | Lists inbound event inbox with validation/idempotency outcome |
| `POST /integrations/callbacks` | `finance.post` | Simulated signed inbound webhook; body `{ eventId, providerReference, eventType, amount, currency, signature }` |
| `POST /integrations/requests/:id/confirm` | `finance.post` | For `AWAITING_CONFIRMATION` requests, generates a signed `payment.succeeded` callback and processes it through the exact callback path |
| `POST /integrations/events/:id/replay` | `finance.post` | Guarded replay of an eligible failed/rejected event (re-signs and reprocesses; never bypasses validation) |

**Request validation before creation:** invoice belongs to active organization; invoice status `POSTED`; amount is a positive 6-decimal string ≤ invoice outstanding; currency equals invoice currency; scenario ∈ `success|pending|failure|timeout`. Idempotency key returns the existing request on repeat.

**Signature:** `HMAC-SHA256(WEBHOOK_SIGNING_SECRET, "${eventId}.${providerReference}.${eventType}.${amount}.${currency}")`, hex encoded, compared with `timingSafeEqual`. Never exposed to the browser; generated server-side for scenario controls.

---

## 4. State machine and settlement invariant

```text
                create               success scenario (signed callback)
  [none] ------------------> PENDING -------------------------------> SUCCEEDED
                               |  \                                   (receipt + journal)
               pending scenario  \  failure scenario / failure callback
                                 v  \
                      AWAITING_CONFIRMATION -> confirm/callback -> SUCCEEDED
                                 |
                       failure callback -> FAILED
                       timeout scenario  -> TIMED_OUT (no automatic settlement)
```

- **Only `SUCCEEDED` settles the invoice.** `FAILED`, `TIMED_OUT` and `AWAITING_CONFIRMATION` never create a receipt or journal.
- Settlement runs in **one Drizzle transaction**: lock `payment_requests` row `FOR UPDATE`; reject if not `PENDING`/`AWAITING_CONFIRMATION`; reject if invoice already fully paid; resolve account map & FX base amount; call `JournalsService.createInTx`/`postInTx` with `sourceType: 'mock_payment_request'` and `sourceId: paymentRequest.id` (DB unique constraint prevents duplicate journals); insert `customer_receipts` (POSTED) + `receipt_allocations`; mark request `SUCCEEDED`; write `audit_logs` and `integration_events`.
- **Duplicate callbacks:** same `event_id` → `DUPLICATE_IGNORED`, no financial effect. Different `event_id` on an already `SUCCEEDED` request → `REJECTED_STATE`, no financial effect. Concurrent callbacks are serialized by the row lock and the unique journal/ Sequelize-free Drizzle constraints.
- **Invalid signature / unknown reference / amount or currency mismatch:** recorded in `integration_events` with sanitized payload, never settle.
- **UI warning:** persistent “SIMULATED PAYMENT — NO REAL MONEY MOVES” notice in the Integration Lab and on invoice payment controls.

---

## 5. Required automated tests

Unit (`src/modules/integrations/signature.spec.ts`): signature generation/verification, tamper detection, sanitized payloads.

Integration (`test/integration/integrations.int.spec.ts`) and API (`test/api/integrations.api.spec.ts`):
1. Creates request for a valid posted invoice and returns provider reference.
2. Rejects wrong organization, wrong invoice status, amount > outstanding, amount/currency mismatch.
3. Success callback settles once: posted receipt, allocation, balanced journal, trial balance impact.
4. Duplicate callback (same `eventId` and distinct `eventId`) has no duplicate receipt/journal.
5. Concurrent duplicate callbacks produce exactly one settlement.
6. Invalid signature rejected (401) and logged safely without settling.
7. Unknown provider reference rejected and logged.
8. Failure and pending do not settle; delayed confirmation settles exactly once.
9. Replay of an eligible failed event follows validation and cannot bypass signature/state checks.
10. Provider config cannot select real providers; demo mode rejects real provider names but allows the simulated ESS cloud providers (`config-validation.spec.ts`, `email-provider.spec.ts`, `cloud-providers.spec.ts`, `integrations-cloud.api.spec.ts`).
