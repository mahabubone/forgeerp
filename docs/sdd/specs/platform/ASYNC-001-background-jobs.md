# ASYNC-001 — Background job infrastructure and first job

> **Module:** Platform / Background Jobs  
> **Status:** Verified  
> **Priority:** Post-P0 (ADR 0001 exception)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-02  
> **Related:** [`ADR 0001`](../../../architecture/adr/0001-background-jobs-redis-bullmq.md), [`change-proposal`](../../change-proposals/background-jobs-and-async-processing.md)

---

## 1. Summary

### User problem

Long-running or periodic work should not block HTTP requests, and retryable jobs need durability and visibility. The monolith baseline excludes Redis/BullMQ by default; ADR 0001 approves a bounded exception for explicitly specified jobs.

### Desired outcome

A Redis-backed BullMQ queue with a **separate worker process** started by a pnpm script, plus one safe first job: **stale session cleanup**. Later jobs are added only by their own specs.

### Scope

**In scope**
- Local Redis via Docker Compose (development substitute only).
- BullMQ queue + worker process in the workspace, started with a pnpm script.
- One scheduled job: purge sessions that are expired or revoked beyond a retention window.
- Job health/readiness logging; worker process exits cleanly on SIGTERM.
- Tests at unit/integration level; CI service for Redis.

**Out of scope**
- Cache/hot-store, event bus, saga, outbox, CQRS.
- Moving posting, stock movements, reservations, or any business state transition into the worker.
- Multi-instance scaling, Kubernetes, production orchestration.
- Any job not named in an approved spec.

## 2. Actors and access

| Actor | Responsibility | Access |
| ----- | -------------- | ------ |
| System | Run scheduled cleanup | Backend-only, no user-facing endpoint |
| Engineer | Operate worker, inspect logs | Local/staging shell |

## 3. Preconditions and assumptions

- Redis reachable via `REDIS_URL`; worker uses the same `DATABASE_URL` as the API.
- Job payloads carry no tenant data for this first job (sessions are global identifiers, never exposed cross-tenant).
- Cleanup is idempotent and safe to rerun.

### Open questions

- **OQ-1:** Retention window for revoked sessions? Default: 7 days.
- **OQ-2:** Cleanup frequency? Default: hourly.
- **OQ-3:** Should the worker share the API build output? Default: yes, separate entrypoint in the same workspace package.

## 4. User workflow

No UI. The scheduler enqueues a repeatable job; the worker deletes stale sessions and logs counts.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-ASYNC-001-001 | Idempotency | Re-running cleanup MUST NOT delete active sessions or produce different results. |
| BR-ASYNC-001-002 | No business logic | The worker MUST NOT implement posting, stock, or document state rules. |
| BR-ASYNC-001-003 | Org scope | Future jobs touching tenant data MUST carry and enforce organization context. |
| BR-ASYNC-001-004 | Exact money | Financial values MUST stay in PostgreSQL numeric, never Redis floats. |
| BR-ASYNC-001-005 | No cache | This slice MUST NOT add a read cache or hot store. |

## 6. Acceptance criteria

- Worker process starts with `pnpm worker`, connects to Redis and PostgreSQL, and logs readiness.
- Scheduled cleanup removes expired/revoked sessions older than the retention window; active sessions remain.
- Duplicate job execution is harmless.
- `pnpm test:all`, worker unit/integration tests, lint, typecheck, build pass.

## 7. Verification plan (test-first)

- Unit: retention-window and staleness helpers.
- Integration: session cleanup against the dedicated test DB; idempotency.
- Worker: queue registration and job handler invocation (mocked queue or Redis test service).
- API/docs: health/staging guide updated; CI Redis service.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-02 | Architecture exception approved (ADR 0001). | User |

## 9. Completion record

- **Implemented in:** A1 — `apps/api` (BullMQ queue + worker entrypoint, session-cleanup service, migration-free; Redis added to Docker Compose/CI) and `pnpm worker` script.
- **Tests:** 4 unit (session-cleanup-math), 4 integration (session cleanup + real BullMQ queue), full suite 321 tests, 10 browser tests.
- **Verified date:** 2026-12-02
- **Known limitations:** Only the stale-session cleanup job is implemented; no cache/hot-store, outbox, or business-state jobs. Worker runs as a pnpm process, not a containerized deployment.