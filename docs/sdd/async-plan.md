# ForgeERP — Background Jobs Plan

> **Status:** In progress — A1 verified; A2–A4 awaiting consent  
> **Version:** 1.0  
> **Created:** 2026-12-02  
> **Related:** [`ADR 0001`](../architecture/adr/0001-background-jobs-redis-bullmq.md), [`change-proposal`](./change-proposals/background-jobs-and-async-processing.md), [`specs/platform/ASYNC-001-background-jobs.md`](./specs/platform/ASYNC-001-background-jobs.md)

---

## 1. Goal

Introduce Redis + BullMQ and a separate worker process under the bounded ADR 0001 exception, starting with one safe, non-business job. No cache, hot-store, event bus, outbox, or CQRS.

## 2. Slices

| Slice | Specs | Outcome |
| ----- | ----- | ------- |
| A1 | ASYNC-001 | Redis/BullMQ infrastructure + worker + stale-session cleanup job |
| A2 | New spec | Notification sweep (low-stock / overdue) moved to a job — requires its own spec |
| A3 | New spec | Long-running report exports — requires its own spec |
| A4 | New ADR + spec | Read caching / hot store — only with measured read bottleneck |

## 3. Order and dependencies

1. **A1** establishes infrastructure and operational patterns. Nothing else starts until A1 is verified.
2. **A2/A3** are separate product slices with their own specs and consent.
3. **A4** is explicitly gated by a measured bottleneck and a new ADR.

## 4. Out of scope

- Caching/hot-store, event buses, sagas, transactional outbox, CQRS, multi-instance scaling, production orchestration.
- Moving any financial posting, stock movement, reservation, or document state transition to async work.
- Any job not named in an approved spec.

## 5. Consent

| Slice | Plan confirmed | Specs approved | Consent | Date |
| ----- | -------------- | -------------- | ------- | ---- |
| A1–A4 | Confirmed | Approved (ASYNC-001) | Granted (A1) | 2026-12-02 | A1 implemented and Verified (Redis/BullMQ worker + session cleanup); A2–A4 need new specs/consent |

No implementation starts until this plan, the ADR, and the A1 spec are approved and consent is granted. Consent is slice-scoped.
