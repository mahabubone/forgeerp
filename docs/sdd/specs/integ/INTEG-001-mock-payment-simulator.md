# INTEG-001 — Mock payment simulator and Integration Lab

> **Module:** Integrations (portfolio program)  
> **Status:** Verified  
> **Priority:** Portfolio program (P4)  
> **Owner:** Lead engineering agent (Portfolio Program, `docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md`)  
> **Created/Verified:** 2026-12-24  
> **Related:** `docs/portfolio/integration-simulator-spec.md`, `docs/portfolio/integrations.md`, ADR 0002

---

## 1. Summary

Demonstrate provider integration behavior for invoice collection without contacting real providers or moving real money. A mock payment provider is exposed inside the existing NestJS modular monolith and managed through a permission-protected Integration Lab UI.

## 2. Business rules

- Payment requests reference a POSTED invoice in the active organization, match its currency, and do not exceed the outstanding balance.
- Amounts are exact `numeric(18, 6)` decimal strings; no floating point arithmetic.
- Request creation is idempotent by `(organization_id, idempotency_key)` and returns the existing request when the same details repeat.
- Callback signature is HMAC-SHA256 over event/request identifiers, type, amount and currency using a server-only secret; invalid signatures are rejected and logged without financial effects.
- Only a signed `payment.succeeded` callback on a `PENDING` or `AWAITING_CONFIRMATION` request settles the invoice. Settlement runs in one Drizzle transaction, locks the request `FOR UPDATE`, creates the customer receipt, allocation, and balanced journal through existing `JournalsService`, and records `audit_logs`.
- Duplicate callbacks (same `event_id`) and callbacks against already-settled requests do not duplicate receipts or journals; unique constraints back this under concurrency.
- Failure, timeout, mismatch and unknown-reference callbacks never settle the invoice.
- Replay re-runs the normal signature/state validation for eligible events and cannot bypass it.
- Demo mode fails closed against real payment/SMS/email providers.

## 3. API and permissions

- `GET /api/v1/integrations/providers` (`finance.view`) — mock provider status + simulation notice.
- `GET /api/v1/integrations/invoices` (`finance.view`) — posted invoices with exact outstanding balance.
- `GET/POST /api/v1/integrations/payment-requests` (`finance.view` / `finance.post`).
- `GET /api/v1/integrations/events` (`finance.view`); `POST /integrations/callbacks` (`finance.post`).
- `POST /api/v1/integrations/requests/:id/confirm` and `POST /api/v1/integrations/events/:id/replay` (`finance.post`).
- Organization is derived from the session; no client-supplied organization id is trusted.

## 4. Verification evidence

| Level | Test | Result |
|---|---|---|
| Unit | `src/modules/integrations/signature.spec.ts` (deterministic signatures, tamper/wrong-secret rejection, sanitization) | Pass |
| Integration | `test/integration/integrations.int.spec.ts` (concurrent duplicate callbacks settle once; tenant scoping) | Pass |
| API | `test/api/integrations.api.spec.ts` (creation, org/invoice/amount/currency rejections, duplicate callbacks, invalid signature, unknown reference, mismatch, pending confirm, failure/timeout, replay) | Pass |
| E2E | `test/e2e/portfolio-demo-journey.e2e.spec.ts`; `apps/web/e2e/portfolio-demo.spec.ts`; `apps/web/e2e/integration-lab.spec.ts` | Pass |
| Config | `src/common/config-validation.spec.ts`, `src/modules/email/email-provider.spec.ts` | Pass |
| Audit | `pnpm audit --prod` | No known vulnerabilities |
