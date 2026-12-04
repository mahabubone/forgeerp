# NOTIF-003 — Scheduled reports and digests

> **Module:** notif  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Users can subscribe to a periodic summary of operational or finance reports delivered by email, generated as a background job.

### Scope
**In scope:** schedule definitions (daily/weekly/monthly), report selection, recipients, job execution, generation failure handling, unsubscribe.
**Out of scope:** ad-hoc report design tools, SMS, external BI.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | Subscribe/unsubscribe | Module view permission |
| System | Generate and send | Worker |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-NOTIF-003-001 | Scheduled reports MUST respect the subscriber's organization and permissions. |
| BR-NOTIF-003-002 | Reports MUST be generated from posted data at execution time. |
| BR-NOTIF-003-003 | Failed generations MUST be reported and retryable. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET/POST /api/v1/report-subscriptions` | Manage subscriptions | Module view permission |
| `DELETE /api/v1/report-subscriptions/:id` | Unsubscribe | Owner or `org.manage` |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: schedule validation. Integration: job execution and scoping. API: permissions. E2E: subscription → scheduled run → email in catcher.

## 8. Dependencies

- NOTIF-002 email delivery.
- A1 worker infrastructure.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** NOTIF-003 — Scheduled reports and digests; see repository modules and migrations.
- **Tests:** unit/integration scheduled report tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
