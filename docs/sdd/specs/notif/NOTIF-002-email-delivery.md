# NOTIF-002 — Email delivery and external notifications

> **Module:** notif  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

The platform can send transactional email through a configured provider with a local mail catcher for development. Password reset, invitations, and optional notification digests use it.

### Scope
**In scope:** SMTP/provider configuration, templated messages, delivery status records, retries via the existing worker, local mail catcher in Docker Compose.
**Out of scope:** marketing campaigns, SMS/push, user notification preferences beyond enable/disable.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| System | Send transactional email | Event-driven |
| Administrator | Configure provider | `org.manage` |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-NOTIF-002-001 | Emails MUST NOT contain passwords or tokens other than the intended one-time link. |
| BR-NOTIF-002-002 | Failed sends MUST be retryable and auditable. |
| BR-NOTIF-002-003 | Local development MUST use a mail catcher, never a real provider. |
| BR-NOTIF-002-004 | Recipients MUST be verified organization users. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET/POST /api/v1/email-settings` | Configure provider | `org.manage` |
| `GET /api/v1/email-deliveries` | Inspect delivery status | `notif.view` |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: template rendering and address validation. Integration: delivery records and retries. API: permissions. E2E: reset/invite email delivered in mail catcher.

## 8. Dependencies

- AUTH-004/005 depend on this slice.
- ADR if a new external service is selected.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** NOTIF-002 — Email delivery and external notifications; see repository modules and migrations.
- **Tests:** unit/integration/API email tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03

- **Known limitation:** Local Mailpit is configured; production provider is not selected.
