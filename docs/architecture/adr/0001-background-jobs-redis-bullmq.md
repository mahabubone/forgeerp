# ADR 0001 — Redis + BullMQ for background jobs

> **Status:** Accepted — architecture exception approved by user on 2026-12-02. Implementation still requires feature specs and scoped consent.  
> **Date:** 2026-12-02  
> **Deciders:** User (explicit approval of option C in `docs/sdd/change-proposals/background-jobs-and-async-processing.md`)  
> **Supersedes:** `AGENTS.md` §2 default exclusion of Redis/BullMQ/separate worker applications for this specific capability.

---

## Context

ForgeERP's approved baseline is a practical modular monolith: one NestJS app, one React SPA, one PostgreSQL database, pnpm/Turborepo. `AGENTS.md` excludes Redis, BullMQ, separate worker apps, event buses, outboxes, and premature caching unless a real, approved product requirement justifies them.

The user requested "proper async-flow and caching, hotstore, etc." and, when asked for the driver, identified **background jobs**. In the change proposal, three options were presented. The user selected **option C**: Redis + BullMQ with a separate worker process, with an ADR required first.

No specific job, volume, SLA, or retry policy has been supplied yet. This ADR records the architecture exception only; it does not define which jobs move to the queue.

## Decision

Allow a **bounded architecture exception**:

1. Introduce **Redis** as a queue backend and **BullMQ** as the queue library.
2. Run a **separate worker process** in the same workspace, started with a pnpm script (not containerized as a scaling strategy).
3. Use the worker **only** for explicitly specified asynchronous jobs. Synchronous business workflows (posting, stock movements, reservations, state transitions) remain in the NestJS request path and Drizzle transactions.
4. Add local Redis via Docker Compose as a development substitute only, consistent with the existing local-development rule.
5. Do **not** introduce a general cache/hot-store, event bus, saga framework, or transactional outbox as part of this decision. Caching requires its own concrete read-bottleneck evidence and a separate proposal/ADR.

## Consequences

### Positive
- Durable, retryable background jobs with scheduling and monitoring primitives.
- Long-running work removed from HTTP request latency.
- Failure visibility through BullMQ job state and retry/backoff.

### Negative / costs
- New runtime dependency (Redis) and deployment unit (worker process).
- Additional local/staging configuration, CI steps, health checks, and monitoring.
- More operational surface for a small team; must be justified by the jobs actually moved.
- Cache/hot-store is explicitly **not** authorized here, so no read-path performance claim is made.

## Implementation constraints (must hold in every follow-up spec)

- Every job payload MUST carry organization context; the worker MUST enforce organization scoping on all data access.
- Business rules MUST stay in NestJS services shared with the API — no duplicate business logic in the worker.
- Money MUST remain PostgreSQL `numeric` / exact decimals; no Redis floats for financial values.
- No posting, cancellation, reversal, or stock mutation may depend solely on an async job without a documented, tested failure path.
- Job handlers MUST be idempotent (duplicate delivery must not duplicate financial or stock effects).
- Local Redis via Docker Compose only; no production orchestration as part of this work.

## Alternatives considered

- **A — in-process async:** rejected by user; insufficient for durable/retryable jobs.
- **B — PostgreSQL-backed job table:** rejected by user in favor of C; would have preserved the single-database baseline.
- **Caching/hot-store now:** not part of this decision; requires demonstrated read bottleneck and a separate ADR.

## Follow-up required before code

- [ ] Feature spec(s) naming the concrete jobs, triggers, payloads, retry/backoff, idempotency keys, and failure UX.
- [ ] Updated plan in `docs/sdd/` with slices and consent record.
- [ ] Explicit user consent for the implementation slice.
- [ ] Update `AGENTS.md` §2 to reflect the approved exception, `docs/technical-arch-v1.1.md`, `README.md`, staging guide, CI, and Docker Compose.

No code has been written under this ADR.
