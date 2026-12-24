# INTEG-002 — ESS cloud simulator adapters (PayStation + GotiSMS)

> **Module:** Integrations (cloud portfolio deployment)  
> **Status:** Implemented — automated tests pass; live ESS/Render smoke pending owner deployment  
> **Priority:** Portfolio cloud deployment  
> **Created/Verified:** 2026-12-24  
> **Related:** `docs/portfolio/cloud-deployment.md`, `docs/portfolio/integration-simulator-spec.md`, ADR 0005

## 1. Summary

Add an external mock-provider mode for the free-tier cloud portfolio deployment:

- **PayStation simulator** (`PAYMENT_PROVIDER=paystation_sim`) implements hosted checkout initiation, per-request callback tokens, unsigned IPN intake, and server-side status v2 verification before exactly-once settlement.
- **GotiSMS simulator** (`SMS_PROVIDER=gotisms_sim`) sends a narrow, fictional payment-receipt SMS after invoice settlement and logs masked recipient/delivery evidence.
- The existing in-process `mock_payment` flow remains for local development and deterministic CI tests.

## 2. Business and security rules

- Provider selection stays inside the NestJS modular monolith; no new service or external SDK.
- Payment initiation runs outside DB transactions; only after provider validation does a single transaction lock the payment request and settle through `JournalsService`/receipt tables.
- PayStation IPN has no signature header: settlement requires a valid per-request callback token (stored hashed), matching invoice/transaction, verified status v2 `success`, and matching amount/currency. Network/status failure returns 503 to allow simulator retry without settlement.
- Duplicate IPN event ids are idempotent (`integration_events.event_id` unique); duplicate callbacks never duplicate receipts or journals.
- GotiSMS sending happens after settlement and is isolated: SMS failure marks the delivery `FAILED` but never reverses a settled payment. Idempotency key = `payment_receipt:<payment_request_id>`; recipients are fictional/masked; no real SMS is sent.
- Demo mode accepts only `mock_payment`/`paystation_sim` and `none`/`mock`/`gotisms_sim`; real provider names are rejected.
- Callback tokens and query strings are not written to request logs.

## 3. Data model (migration 0034)

- `payment_requests`: `provider`, `provider_trx_id`, `checkout_url`, `callback_token_hash`, `created_by`; scenario allows `hosted`; provider check constraint.
- `sms_deliveries`: organization, provider, invoice/payment request refs, masked recipient, template/message, status (`PENDING`/`SENT`/`FAILED`/`SKIPPED`), provider reference, idempotency key (unique per org), attempts, sanitized response metadata, timestamps.
- `integration_events` reuses existing provider/status columns with `provider='paystation_sim'`.

## 4. Configuration

- `PAYMENT_PROVIDER`, `PAYSTATION_BASE_URL`, `PAYSTATION_MERCHANT_ID`, `PAYSTATION_PASSWORD`, `PUBLIC_API_URL` (or `RENDER_EXTERNAL_URL`), optional `PAYSTATION_TIMEOUT_MS`.
- `SMS_PROVIDER`, `GOTISMS_BASE_URL`, `GOTISMS_API_KEY`, `GOTISMS_SENDER_ID`, optional `GOTISMS_TIMEOUT_MS`, `DEMO_SMS_RECIPIENT`.
- Startup fails fast when a configured provider lacks credentials: `SMTP_USER`/`SMTP_PASSWORD` (production `EMAIL_PROVIDER=smtp`), `PAYSTATION_MERCHANT_ID`/`PAYSTATION_PASSWORD`/`PUBLIC_API_URL` (`paystation_sim`), or `GOTISMS_API_KEY` (`gotisms_sim`).
- All secrets/fake credentials supplied via environment only; no values committed.

## 5. Verification evidence

| Level | Test | Result |
|---|---|---|
| Unit | `src/modules/integrations/cloud-providers.spec.ts` (config, initiation, timeout/error, status normalization, IPN sanitization, GotiSMS send/idempotency/rejection) | Pass |
| API | `test/api/integrations-cloud.api.spec.ts` (provider status, hosted request/idempotency, token rejection, status-v2 verification, exactly-once settlement, duplicate IPN, SMS log, mismatch, timeout) | Pass |
| Config | `src/common/config-validation.spec.ts` (cloud providers/rediss/worker/trusted proxy) | Pass |
| Email/SMTP | `src/modules/email/email-provider.spec.ts`; `test/integration/email.int.spec.ts` (explicit Brevo SMTP in demo mode without org settings; demo/invalid recipients skipped) | Pass |
| Live cloud smoke | ESS + Render + Netlify + Brevo checklist in `docs/portfolio/cloud-deployment.md` | Pending owner deployment |
