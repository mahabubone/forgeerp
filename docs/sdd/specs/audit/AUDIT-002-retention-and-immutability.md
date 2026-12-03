# AUDIT-002 — Audit retention and immutability

> **Module:** audit  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Audit history becomes a governed record: append-only enforced, retained for a defined period, searchable by actor/action/entity, and includes authentication events.

### Scope
**In scope:** DB-level append-only guard, retention policy and archival job, auth event logging, audit search/filter/export, sensitive-value redaction.
**Out of scope:** external SIEM, WORM storage, legal hold workflows.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Auditor/Administrator | Search and export audit | `audit.view` |
| System | Retain/archive | Automatic |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUDIT-002-001 | Audit entries MUST NOT be editable or deletable by application users. |
| BR-AUDIT-002-002 | Passwords, tokens, and secrets MUST NOT be stored in audit entries. |
| BR-AUDIT-002-003 | Retention MUST be explicit and documented. |
| BR-AUDIT-002-004 | Auth success/failure, MFA, password, and reset events MUST be recorded. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET /api/v1/audit/search` | Filter audit | `audit.view` |
| `GET /api/v1/audit/export` | CSV export | `audit.view` |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: redaction/retention helpers. Integration: DB immutability and archival. API: permissions. E2E: trace a posting and an auth event.

## 8. Dependencies

- A1 worker for archival job.
- AUTH-004/006/007 emit events.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** AUDIT-002 — Audit retention and immutability; see repository modules and migrations.
- **Tests:** integration audit retention + DB trigger test; full suite 393 tests pass.
- **Verified date:** 2026-12-03
