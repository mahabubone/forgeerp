# AUTH-008 — Login transport hardening

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational partial closure)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](../../../sdd/operational-readiness-plan.md)

---

## 1. Summary

Add CSRF protection for cookie-authenticated state changes and per-IP throttling for failed logins. Per-account lockout already exists in AUTH-006; this spec closes the remaining transport gaps without new infrastructure.

### Scope
**In scope:** per-IP failed-login counters with time-bounded throttling, hashed IP storage, CSRF double-submit cookie + header enforcement on unsafe methods, audit events for throttling/CSRF rejection, browser/API tests.
**Out of scope:** per-account lockout redesign (AUTH-006), MFA (AUTH-007), WAF/rate-limit services.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Unauthenticated visitor | Sign in | Throttled after repeated failures |
| Authenticated user | Mutate via cookie session | Valid CSRF token |
| System | Track attempts and reject | Automatic |

## 3. Open questions

- **OQ-1:** Exact thresholds/retention/cadence to be confirmed at approval gate; defaults are stated in rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-008-001 | IP addresses MUST be hashed before storage. |
| BR-AUTH-008-002 | Unsafe methods MUST require a CSRF header matching a readable, non-httpOnly cookie. |
| BR-AUTH-008-003 | Safe methods (GET/HEAD/OPTIONS) MUST NOT require CSRF. |
| BR-AUTH-008-004 | Per-IP throttling MUST be time-bounded and generic in responses. |
| BR-AUTH-008-005 | Rejections MUST be auditable without logging raw IPs or credentials. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/auth/login` | Authenticate with IP throttle | Generic 401/429 |
| `GET/POST /api/v1/auth/csrf` | Issue/read CSRF cookie | Non-httpOnly cookie only |

## 6. Acceptance criteria

- Happy path and important failure cases pass at unit, integration, API, and E2E/worker levels.
- No secrets, raw IPs, or credentials appear in logs, responses, or audit records.
- Organization scoping and permissions enforced server-side where applicable.

## 7. Verification plan (test-first)

Unit: IP hashing, CSRF comparison, throttle math. Integration: attempt table, idempotency. API: CSRF enforcement and throttling. Browser: unsafe request without token rejected, login with token succeeds.

## 8. Dependencies

- AUTH-006 lockout.
- No new infrastructure; PostgreSQL only.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** n
- **Verified date:** 2026-12-04
