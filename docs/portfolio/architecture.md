# ForgeERP Architecture

> Reflects the actual source tree and local process topology. **Not** a target-state diagram.  
> Verified against commit `6f7ac4e686a07acbd79e049339edfe227b56438f` plus portfolio program changes (2026-12-24).

## System context

```text
Visitor (HTTPS)
   │
   ▼
Reverse proxy (owner-managed; TLS, headers, /api routing)   [NOT configured by agents]
   ├── static React + Vite SPA build
   └── /api/v1 ──> NestJS API process (private)
                      ├── Controller → Service → Drizzle ORM
                      ├── AuthGuard + PermissionGuard + CSRF + RateLimit + SecurityHeaders
                      └── PostgreSQL (private, one database)
                   Redis + BullMQ worker (private process)
                      └── session-cleanup · report-schedule-run · backup-run · backup-verify-run · demo-cleanup
```

> **Cloud profile (ADR 0005, 2026-12-24):** the same monolith runs as a Netlify static SPA + `/api` proxy → Render free web service (NestJS API with the BullMQ worker optionally embedded via `WORKER_EMBEDDED=true`) → Neon PostgreSQL + external free TLS Redis (`rediss://`) + ESS external mock simulators (PayStation hosted checkout, GotiSMS) + Brevo SMTP for real non-demo email. The diagram above remains the local/private topology; cloud secrets live only in provider environment settings.

## Monolith boundaries

`apps/api/src/app.module.ts` imports 26 feature modules + `DatabaseModule`. Feature modules own their controllers, services and DTOs and communicate through direct NestJS dependency injection (e.g. `IntegrationsModule` imports `FinanceModule` for `JournalsService`).

| Layer | Responsibility |
|---|---|
| Controller | Route prefix under `/api/v1`, DTO validation via `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, `@UseGuards(AuthGuard, PermissionGuard)`, `@RequirePermission(...)`, HTTP status |
| Service | Business rules, state transitions, decimal-safe calculations, transaction boundaries |
| Drizzle | `db.transaction(...)` with `FOR UPDATE` row locks on stock balances/reservations/payment requests; `tx` passed through every participating query |
| Database | 96 tables, 36 reviewed migrations; `numeric(18, 6)` money and quantities; unique constraints for document numbers, reservations, source-document journals and idempotency keys; append-only `audit_logs` triggers |

### Request path example (simulated invoice payment)

`POST /api/v1/integrations/payment-requests` → `IntegrationsController.create` → `IntegrationsService.createRequest` (validates organization, invoice status, outstanding amount, currency, idempotency) → `integrationEvents` / `paymentRequests` → signed callback in `processCallback` (or, in the cloud profile, PayStation hosted checkout then public webhook `handlePaystationWebhook` with callback-token check + status-v2 verification) → `JournalsService.createInTx/postInTx` + `customer_receipts` + `receipt_allocations` in one transaction → `audit_logs`. After settlement in the cloud profile, a fictional receipt SMS is recorded in `sms_deliveries` via the ESS GotiSMS mock simulator; SMS failure never reverses settlement.

## Frontend API wake gate

`apps/web/src/main.tsx` wraps `AuthProvider` and the router in `ApiWakeGate`. On load it probes `/api/v1/health/live` via `apps/web/src/api/health.ts`; until healthy it mounts only a blocking wake dialog (shared `Dialog` with `dismissible={false}`) with CSS-only animation, automatic retry/backoff, elapsed/attempt status, offline/online handling and **Retry now**. The app mounts at the original URL once healthy. `apps/web/src/api/client.ts` emits availability signals for network failures and 502/503/504; a mid-session signal reopens the dialog while keeping the app mounted, and recovery calls `queryClient.invalidateQueries()` so active queries refetch.

## Tenant and permission scoping

- `AuthGuard` reads the `forgerp_session` cookie, hashes it (SHA-256), resolves a non-revoked `sessions` row and active membership, and computes permissions from `membership_roles`.
- `requireOrganizationId(user)` derives the organization from the session; client-supplied `organizationId` is ignored or rejected.
- All tenant-owned queries filter by `organization_id`; negative tests prove cross-tenant denial (`test/api/security.api.spec.ts`, `test/api/demo.api.spec.ts`, `test/integration/tenancy.int.spec.ts`).
- Frontend permission checks (`apps/web/src/auth/permissions.ts`) are presentation-only.

## Data integrity concepts

- **Inventory:** `stock_balances` holds on-hand, reserved and weighted-average cost; available = on-hand − reserved. Every change writes `stock_movements` with `source_type` and `source_reference`. Reservations use `reservations.request_id` uniqueness; balance deductions lock rows `FOR UPDATE`.
- **Accounting:** journals consist of balanced debit/credit lines stored as exact decimals. Posted journals cannot be mutated; reversals create linked balancing journals. `journals` has a unique `(organization_id, source_type, source_id)` constraint preventing duplicate financial effects. Reports derive from posted lines.
- **Production output costing:** issued material cost is divided by `work_order.plannedQuantity` with `divideDecimal` (scaled BigInt) and capitalized into finished-goods weighted-average cost.
- **Audit:** database triggers `audit_logs_no_update` and `audit_logs_no_delete` enforce append-only history. A narrow trigger exception (migration 0033) allows FK cascade nulling of `organization_id`/`actor_id` solely during demo workspace teardown, preserving all audit rows.

## Demo workspace isolation

`demo_workspaces` links a disposable organization to an expiry and hashed creator IP. `demo_sessions` links the visitor's session to a least-privilege role preset. `POST /api/v1/demo/start` provisions a fresh Northstar-style organization using the shared `seedNorthstarOrganization` template; `cleanupExpired()` calls the reviewed `cleanup_demo_organization(uuid)` SQL function (migration 0031/0032) that deletes tenant rows in FK-safe order. Non-demo organizations are never referenced by `demo_workspaces` and are never touched.

## Background work

One BullMQ worker schedules hourly `session-cleanup` and `demo-cleanup`, daily `report-schedule-run`, and (only when `BACKUP_ENABLED` is not `false`) `backup-run` and weekly `backup-verify-run`. It normally runs as a separate private process (`pnpm worker`, `apps/api/src/worker/main.ts`); in the single-service cloud profile it can run embedded in the API process via `WORKER_EMBEDDED=true` sharing the same external Redis queue. No queue infrastructure is required inside the API process unless the embedded worker is enabled. `BACKUP_ENABLED=false` is used in the cloud profile because Render's local disk is ephemeral; `IN_PROCESS_MAINTENANCE=true` offers a DB-only cleanup fallback when no Redis worker is available.
