# ADR 0002 — In-process mock provider simulator

> **Status:** Accepted — Portfolio Program (owner-authorized batch execution, 2026-12-24)  
> **Date:** 2026-12-24  
> **Related:** `docs/portfolio/integration-simulator-spec.md`, `docs/sdd/specs/integ/INTEG-001-mock-payment-simulator.md`

## Context

The portfolio showcase needs to demonstrate payment-provider integration, signed webhooks, idempotency and accounting settlement without real money, real credentials, or additional infrastructure. `AGENTS.md` requires a practical modular monolith and excludes unnecessary services or event-bus infrastructure.

## Decision

Implement the mock payment provider as a feature module (`apps/api/src/modules/integrations/`) inside the existing NestJS process using `Controller → Service → Drizzle`, with:

- HMAC-SHA256 callback signatures over a server-side `WEBHOOK_SIGNING_SECRET`;
- durable `payment_requests` and `integration_events` tables;
- settlement through existing `JournalsService` and receipt/accounting tables in one transaction;
- idempotency enforced by unique constraints and row locking;
- demo-mode fail-closed config rejecting real provider selection;
- a restricted Integration Lab UI.

No separate provider service, queue, SDK, webhook relay or real network calls are added as the local/CI default. General SMS simulation remains out of scope because no existing SMS workflow exists in the product.

> **Cloud-profile extension (2026-12-24):** ADR 0005 and INTEG-002 add optional ESS external mock-simulator adapters (`paystation_sim`, `gotisms_sim`) and explicit Brevo SMTP for the free-tier cloud deployment. The in-process `mock_payment` provider and simulated-only email default remain unchanged for local development and deterministic tests.

## Consequences

- Positive: safe, deterministic demos; no secrets or real providers; reuses existing finance integrity.
- Negative: the simulator shares the API process; a future real provider would need an adapter seam and external lifecycle handling.
- Constraints: callback processing must remain outside-open-transaction free on network calls; amounts/currencies exact; duplicate callbacks never double-settle.
