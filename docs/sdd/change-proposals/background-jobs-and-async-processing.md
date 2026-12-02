# Change Proposal — Background jobs and async processing

> **Status:** Draft — awaiting user decision  
> **Date:** 2026-12-02  
> **Proposed by:** Engineering (at user request)  
> **Affected feature specs:** None yet. Cross-cutting platform capability.  
> **Related:** `AGENTS.md` §2 (non-negotiable architecture baseline), `docs/sdd/workflow.md` §3/§4, `docs/technical-arch-v1.1.md`

---

## 1. Context

ForgeERP is an approved **practical modular monolith**: one NestJS backend, one React SPA, one PostgreSQL database, REST, Drizzle, pnpm/Turborepo. `AGENTS.md` explicitly places Redis, BullMQ, separate worker applications, event buses, transactional outboxes, and premature caching **out of scope by default** unless a real, approved product requirement justifies them.

The user has indicated that background jobs are needed. No specific job, volume, latency target, or failure-recovery requirement has been supplied yet. This proposal records the request and frames the decision; it does **not** authorize implementation.

## 2. Problem or opportunity

Some work should not run inside the request/response cycle. Candidate examples (to be confirmed):
- Generated report exports or document PDFs that take longer than a normal API call.
- Periodic maintenance: low-stock/overdue-notification sweeps, reconciliation checks, session cleanup.
- Retryable side effects (e.g., email delivery) that must survive a process restart.

Without a defined workload, selecting infrastructure would be premature. A wrong choice adds operational cost (Redis/BullMQ worker process, queue monitoring, cache invalidation) to a small-team monolith.

## 3. Proposed change (pending decision)

Decide which of three levels is actually required:

| Option | Description | Fits baseline? |
| ------ | ----------- | -------------- |
| **A — In-process async** | NestJS async methods / scheduled tasks inside the existing API process; no new infrastructure; jobs are ephemeral and lost on restart. | Yes |
| **B — PostgreSQL-backed job table** | Durable job records in the existing database, processed by a worker registered inside the NestJS app (same process/start command). Retries and status are persisted. No Redis or separate worker app. | Yes, with explicit approval |
| **C — Redis + BullMQ + separate worker** | Dedicated queue and worker process; best throughput and rich retry/scheduling features. New runtime dependency and deployment unit. | No — requires architecture exception, ADR, and explicit consent |

**Recommendation:** start with **A** for fire-and-forget work and **B** only for jobs that must survive restarts. Choose **C** only if a concrete requirement (volume, SLA, multi-instance deployment) makes A/B inadequate.

## 4. Scope impact

**Included (proposal only)**
- Recording the requirement, options, and decision in `docs/`.
- If approved: implement the selected option behind a small application service, with tests and documentation.

**Not included**
- Redis, BullMQ, hot-store/cache layers, separate worker deployments — unless option C is explicitly approved.
- Event buses, sagas, transactional outbox, CQRS.
- Changes to business workflows or persisted financial/inventory documents.

## 5. Impact assessment

| Area | Impact | Notes |
| ---- | ------ | ----- |
| Product requirements | None to minor | No user-visible behavior defined yet. |
| User journeys and UI | None | Jobs would be invisible to users initially. |
| Permissions and org scope | Minor (future) | Any job touching tenant data must carry organization context. |
| Existing documents and data | None | No migration for option A; option B adds a new job table only. |
| Inventory behavior | None | No stock mutation should move into async work without a spec. |
| Financial behavior | None | Posting/reversal stays synchronous and transactional. |
| Reports and exports | Minor (future) | Long-running exports are the most likely first use case. |
| Tests and documentation | Minor | New tests at unit/integration level; update `AGENTS.md`/architecture if exception approved. |

## 6. Acceptance criteria

- [ ] Specific jobs, volume, retry, and latency requirements are documented.
- [ ] One of options A/B/C is approved with rationale.
- [ ] If C is approved, an ADR records why the monolith baseline exception is justified.
- [ ] No infrastructure introduced before the decision.

## 7. Migration or compatibility considerations

None for this proposal. Option B would add a new table via a reviewed Drizzle migration; option C adds new runtime services and environment variables and requires staging support (Docker Compose service, CI, monitoring).

## 8. Alternatives considered

- **Redis/BullMQ now:** rejected as premature without a concrete workload; conflicts with `AGENTS.md` §2.
- **Caching/hot store now:** rejected; no demonstrated read bottleneck, and cache invalidation would add correctness risk to financial/tenant-scoped data.
- **Do nothing:** acceptable until a named job with measurable pain exists.

## 9. Open questions and risks

- Which exact jobs must be asynchronous? What are their sources and triggers?
- Must jobs survive process restart? What retry/backoff and dead-letter behavior is required?
- Expected volume and latency? Single instance or multi-instance deployment?
- Who owns operational monitoring if a new queue/worker is added?

## 10. Decision

- **Decision:** Pending
- **Decision maker:** User
- **Date:** —
- **Reason:** Awaiting concrete job requirements and selection of option A/B/C.
- **Documents to update on approval:** `AGENTS.md` (if exception), `docs/technical-arch-v1.1.md`, relevant feature spec(s), `README.md`, staging guide.

---

No code has been written for this proposal.
