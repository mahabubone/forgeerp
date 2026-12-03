# NOTIF-004 — Production email provider configuration

> **Module:** notif  
> **Status:** Verified  
> **Priority:** Post-P0 (operational partial closure)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](../../../sdd/operational-readiness-plan.md)

---

## 1. Summary

A production-capable email transport is selectable by configuration without committing credentials; local development continues to use Mailpit.

### Scope
**In scope:** `EMAIL_PROVIDER` selection (local SMTP/mailpit vs generic SMTP), env validation, TLS/auth options, connection test, staging guide, provider-independent templates.
**Out of scope:** third-party SDK integrations, email marketing, DKIM/SPF setup.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Administrator | Configure provider | `org.manage` |
| System | Send via configured transport | Event-driven |

## 3. Open questions

- **OQ-1:** Exact thresholds/retention/cadence to be confirmed at approval gate; defaults are stated in rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-NOTIF-004-001 | Production MUST NOT use the local mail catcher. |
| BR-NOTIF-004-002 | Credentials MUST come from environment, never source or UI logs. |
| BR-NOTIF-004-003 | A failed connection test MUST be reported without leaking credentials. |
| BR-NOTIF-004-004 | Templates MUST remain provider-independent. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/email/test` | Verify transport | Org scoped |
| `GET /api/v1/email/settings` | Show non-secret config | `org.view` |

## 6. Acceptance criteria

- Happy path and important failure cases pass at unit, integration, API, and E2E/worker levels.
- No secrets, raw IPs, or credentials appear in logs, responses, or audit records.
- Organization scoping and permissions enforced server-side where applicable.

## 7. Verification plan (test-first)

Unit: provider config validation. Integration: transport factory with fake SMTP. API: test endpoint redaction. Docs: staging guide.

## 8. Dependencies

- NOTIF-002 local delivery.
- OPS-002 config validation.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** n
- **Verified date:** 2026-12-04
