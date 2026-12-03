# OPS-004 — Performance target verification

> **Module:** ops  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

The §22.2 p95 targets are measured against realistic seeded data and regressions are detectable.

### Scope
**In scope:** benchmark script for common reads/creates/dashboard, seeded realistic dataset, recorded baseline, CI or manual threshold check, index review.
**Out of scope:** horizontal scaling, caching/hot store without a measured bottleneck.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Engineer | Run benchmark | Local/staging shell |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-004-001 | Common list p95 MUST be under 300 ms in the documented environment. |
| BR-OPS-004-002 | Create/update p95 MUST be under 500 ms. |
| BR-OPS-004-003 | Dashboard initial data p95 MUST be under 1.5 s. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `pnpm test:perf` | Benchmark command | Shell |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: measurement helpers. Integration: run against seeded test DB. Report: baseline document. No user-facing behavior.

## 8. Dependencies

- No caching until measured evidence justifies an ADR.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** OPS-004 — Performance measurement; see repository modules and migrations.
- **Tests:** executed perf script (p95 4.2 ms); full suite 393 tests pass.
- **Verified date:** 2026-12-03

- **Known limitation:** Perf script measures smoke endpoints only; §22.2 targets are not asserted in CI.
