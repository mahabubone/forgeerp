# Integration Simulator

Implementation contract and test matrix: [`integration-simulator-spec.md`](./integration-simulator-spec.md). Cloud ESS adapters and free-tier deployment: [`INTEG-002-ess-cloud-simulators.md`](../sdd/specs/integ/INTEG-002-ess-cloud-simulators.md), [`cloud-deployment.md`](./cloud-deployment.md).

## Cloud ESS simulator adapters (2026-12-24)

- `PAYMENT_PROVIDER=paystation_sim`: calls ESS PayStation `initiate-payment`, stores hosted checkout URL + hashed per-request callback token, accepts unsigned IPN at public `/api/v1/integrations/webhooks/paystation`, verifies via status v2 (`merchantId` header + `trxId`) and settles exactly once through existing finance services. Timeout amount `888` returns `TIMED_OUT` without settlement.
- `SMS_PROVIDER=gotisms_sim`: sends a narrow fictional payment-receipt SMS after settlement using ESS GotiSMS `/api/messages/send` with `Idempotency-Key`, records masked recipient + provider batch reference + status in `sms_deliveries` (Integration Lab), and never fails settlement if SMS fails.
- `PAYMENT_PROVIDER=mock_payment` remains the local/CI in-process deterministic simulator.

## Provider boundary

| Capability | Local/CI & demo default | Cloud profile | External network? |
|---|---|---|---|
| Payment gateway | `mock_payment` (in-process HMAC-signed callback simulator) | `paystation_sim` (ESS PayStation hosted checkout simulator + status v2 verification) | Local **No**; cloud mock simulator **Yes** (fake credentials, no real money) |
| Email delivery | `local` Mailpit (dev) or `demo` simulated (`DEMO_MODE=true` records `email_deliveries`) | Explicit `smtp` (Brevo relay) for real non-demo recipients; `@demo.invalid`/`invalid.local` stay simulated | Cloud **Yes for real recipients only** when SMTP configured |
| SMS gateway | `none` (default) or `mock` in-process | `gotisms_sim` (ESS GotiSMS simulator receipt SMS + `sms_deliveries` log) | Cloud mock simulator **Yes** (fictional numbers, no real SMS) |
| Real providers | Not selectable; real provider names rejected by `validateConfig` | Same; only ESS mock simulators and explicit Brevo SMTP allowed | n/a |

`GET /api/v1/integrations/providers` reports the active payment provider (`provider` / `paymentProvider`), `smsProvider`, messaging providers (`email`, `sms`), `demoMode`, `simulated: true` and the notice `SIMULATED PAYMENT — NO REAL MONEY MOVES`. No credentials, PAN, CVV or bank details are collected or stored.

## Payment lifecycle

```text
POST /integrations/payment-requests (amount, currency, invoice, scenario, idempotencyKey)
   ├── success    → PENDING → signed payment.succeeded callback → SUCCEEDED (one receipt + one journal)
   ├── pending    → AWAITING_CONFIRMATION → POST /requests/:id/confirm (signed callback) → SUCCEEDED
   ├── failure    → FAILED via signed payment.failed callback (no financial effect)
   └── timeout    → TIMED_OUT (no automatic settlement)
```

- Signature: `HMAC-SHA256(WEBHOOK_SIGNING_SECRET, eventId.providerReference.eventType.amount.currency)` compared with `timingSafeEqual`.
- `integration_events` records every callback with sanitized payload, signature validity, processing status (`ACCEPTED`, `DUPLICATE_IGNORED`, `REJECTED_INVALID_SIGNATURE`, `REJECTED_UNKNOWN_REFERENCE`, `REJECTED_STATE`, `REJECTED_MISMATCH`) and result.
- Settlement runs in one Drizzle transaction with `FOR UPDATE` on `payment_requests`, unique `(organization_id, source_type, source_id)` on `journals`, unique `event_id` on `integration_events` and `(organization_id, idempotency_key)` on `payment_requests`.
- Replay (`POST /integrations/events/:id/replay`) re-signs and reprocesses eligible events through the same validation — it never bypasses signature or state checks.

## Integration Lab UI

`/integrations` is available to users with `finance.view` (Demo Administrator preset includes `finance.view` + `finance.post`; no organization or user administration permissions). The page shows provider status, simulation warning, a scenario form with collectible invoices (`GET /integrations/invoices`), payment requests with status filters, the event inbox with sanitized payload preview and confirmation-guarded replay, and a simulated SMS delivery log (`GET /integrations/sms`). In the cloud profile (`PAYMENT_PROVIDER=paystation_sim`) the scenario selector is replaced by hosted checkout creation with an "Open checkout" link; PayStation events are only replayed by the external simulator, not the UI.
