# AUTH-004 — Password lifecycle and recovery

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

An active user can change their own password; an administrator can reset another user's password; a user who forgets their password can recover their account through a time-limited, single-use token delivered by email. Passwords have an explicit policy and rotation metadata.

### Scope
**In scope:** self-service change (requires current password), admin reset, forgot-password request/reset via email token, password policy, `passwordChangedAt` and `mustChangePassword`, forced change on first login/reset, audit events for all password operations.
**Out of scope:** self-registration, social login, MFA (AUTH-007), email service implementation (NOTIF-002).

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | Change own password | Authenticated session |
| Administrator | Reset another user's password | `user.manage` |
| Unauthenticated visitor | Request and complete a password reset | Valid email + token |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-004-001 | A password change MUST require the current password. |
| BR-AUTH-004-002 | Reset tokens MUST be single-use, time-limited, and hashed at rest. |
| BR-AUTH-004-003 | Reset responses MUST NOT disclose whether an email exists. |
| BR-AUTH-004-004 | A password reset MUST revoke the user's existing sessions. |
| BR-AUTH-004-005 | Passwords MUST be hashed with scrypt and MUST NOT be logged. |
| BR-AUTH-004-006 | `mustChangePassword` MUST block ordinary work until changed. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/auth/password/change` | Change own password | Current password required |
| `POST /api/v1/users/:id/password/reset` | Admin reset | `user.manage` |
| `POST /api/v1/auth/password/forgot` | Request reset token | Generic 202 response |
| `POST /api/v1/auth/password/reset` | Complete reset | Token, new password |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: password policy/token helpers. Integration: token single-use, session revocation, forced-change flag. API: permissions, generic responses, validation. E2E: change, forgot, reset, forced change. Browser: failure paths.

## 8. Dependencies

- Email delivery (NOTIF-002).
- Auth audit events (AUDIT-002).

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** AUTH-004 — Password lifecycle and recovery; see repository modules and migrations.
- **Tests:** unit/integration/API/E2E password tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
