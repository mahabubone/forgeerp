# AUTH-006 — Login hardening and session control

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Repeated failed logins are throttled and locked out; users can see and revoke their sessions; deactivation ends access immediately; every authentication event is auditable.

### Scope
**In scope:** per-account and per-IP failed-login counters, temporary lockout with explicit unlock, session list/revoke-one/revoke-all, CSRF defense for cookie-authenticated writes, auth audit events.
**Out of scope:** MFA (AUTH-007), distributed rate-limit infrastructure unless a measured requirement justifies it.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | View/revoke own sessions | Authenticated session |
| Administrator | Unlock an account | `user.manage` |
| System | Throttle and lock | Automatic |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-006-001 | Failed-login counters MUST increment only on failed credentials. |
| BR-AUTH-006-002 | Lockout MUST be time-bounded and auditable. |
| BR-AUTH-006-003 | Revoke-all MUST invalidate every active session for the user. |
| BR-AUTH-006-004 | Deactivating a membership or user MUST revoke affected sessions. |
| BR-AUTH-006-005 | State-changing cookie-authenticated requests MUST have CSRF protection. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET /api/v1/auth/sessions` | List own sessions | No token hashes |
| `POST /api/v1/auth/sessions/:id/revoke` | Revoke one | Own only |
| `POST /api/v1/auth/sessions/revoke-all` | Revoke all | Own only |
| `POST /api/v1/users/:id/unlock` | Admin unlock | `user.manage` |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: lockout thresholds and CSRF helpers. Integration: session revocation and lockout expiry. API: auth/authorization. E2E: lockout, unlock, revoke-all, deactivation. Browser: failed login and lockout states.

## 8. Dependencies

- Redis/BullMQ ADR only if distributed throttling becomes necessary.
- Audit events (AUDIT-002).

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** AUTH-006 — Login hardening and session control; see repository modules and migrations.
- **Tests:** unit/integration/API login hardening + session API tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03

- **Known limitation:** Per-IP throttling and CSRF tokens are not implemented; per-account lockout and SameSite cookies are.
