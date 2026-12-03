# PRIV-001 — Personal data lifecycle and privacy controls

> **Module:** privacy  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Personal data has explicit retention, export, and deletion workflows so offboarding and data-subject requests can be handled.

### Scope
**In scope:** user data export, deletion/anonymization workflow with financial-history preservation, retention policy for inactive users, consent/audit notes.
**Out of scope:** full GDPR/legal compliance claim, cross-border transfer rules, statutory requests without review.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Administrator | Export/delete user data | `user.manage` + confirmation |
| System | Retention enforcement | Scheduled job |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-PRIV-001-001 | Deletion MUST preserve posted financial and inventory history with anonymized actor references. |
| BR-PRIV-001-002 | Exports MUST be organization scoped. |
| BR-PRIV-001-003 | Deletion MUST be confirmed and audited. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET /api/v1/users/:id/export` | Export personal data | `user.manage` |
| `POST /api/v1/users/:id/delete` | Anonymize/delete | Confirmation required |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: anonymization helpers. Integration: history preservation. API: permissions and confirmation. E2E: export → delete → history still traceable.

## 8. Dependencies

- AUDIT-002 retention.
- AUTH-005 deactivation.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** PRIV-001 — Personal data lifecycle and privacy controls; see repository modules and migrations.
- **Tests:** integration privacy tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
