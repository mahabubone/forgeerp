# OPS-001 — Observability and structured logging

> **Module:** platform  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Runtime behavior becomes diagnosable: structured logs, request correlation IDs, readiness/liveness detail, and basic metrics without introducing a separate monitoring platform.

### Scope
**In scope:** structured JSON logs, request ID middleware, error logging without secrets, `/health/live` and `/health/ready`, in-process metrics counters (requests, errors, queue depth).
**Out of scope:** Prometheus/Grafana, distributed tracing, centralized log aggregation until a requirement exists.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Engineer | Diagnose failures | Local/staging shell |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-OPS-001-001 | Logs MUST NOT contain passwords, tokens, or full request bodies with secrets. |
| BR-OPS-001-002 | Every request MUST have a correlation ID in logs and error responses. |
| BR-OPS-001-003 | Readiness MUST check database and Redis queue connectivity. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET /api/v1/health/live` | Process liveness | Public |
| `GET /api/v1/health/ready` | Dependency readiness | Public |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: log redaction and correlation helpers. Integration: health checks. API: response headers. Browser: error correlation display.

## 8. Dependencies

- A1 worker health needs queue metrics.
- No new infrastructure by default.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** OPS-001 — Observability and structured logging; see repository modules and migrations.
- **Tests:** unit/API observability tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
