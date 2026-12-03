# OPS-006 — CI performance gate

> **Module:** ops  
> **Status:** Verified  
> **Priority:** Post-P0 (operational partial closure)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](../../../sdd/operational-readiness-plan.md)

---

## 1. Summary

The §22.2 p95 targets are asserted in CI against a realistic seeded dataset, not smoke endpoints only.

### Scope
**In scope:** deterministic dataset seed for perf, benchmark script for common list/create/dashboard requests, p95 thresholds as config, CI job with API + PostgreSQL, baseline report.
**Out of scope:** horizontal scaling, caching, load-test services.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| System | Run benchmark | CI |
| Engineer | Read report | Artifact/log |

## 3. Open questions

- **OQ-1:** Exact thresholds/retention/cadence to be confirmed at approval gate; defaults are stated in rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-006-001 | List reads p95 MUST be under 300 ms in the documented environment. |
| BR-OPS-006-002 | Create/update p95 MUST be under 500 ms. |
| BR-OPS-006-003 | Dashboard p95 MUST be under 1.5 s. |
| BR-OPS-006-004 | Thresholds MUST be configurable with a documented rationale. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `pnpm test:perf:ci` | Benchmark with thresholds | CI env |

## 6. Acceptance criteria

- Happy path and important failure cases pass at unit, integration, API, and E2E/worker levels.
- No secrets, raw IPs, or credentials appear in logs, responses, or audit records.
- Organization scoping and permissions enforced server-side where applicable.

## 7. Verification plan (test-first)

Unit: percentile/threshold helpers. Integration: seeded dataset. CI: job added and passing. Docs: baseline recorded.

## 8. Dependencies

- OPS-004 script.
- No caching until measured bottleneck justified by ADR.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** n
- **Verified date:** 2026-12-04
