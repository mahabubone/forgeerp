# AUTH-007 — Multi-factor authentication

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Privileged users can enroll a TOTP authenticator and use a one-time code at sign-in, with recovery codes for lost devices.

### Scope
**In scope:** TOTP enrollment/verification, recovery codes, mandatory MFA policy for selected roles, MFA reset by administrator, audit events.
**Out of scope:** SMS, hardware keys, social login.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | Enroll/verify MFA | Authenticated session or valid password |
| Administrator | Require/reset MFA for others | `user.manage` |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-007-001 | TOTP secrets MUST be encrypted at rest and never returned after enrollment. |
| BR-AUTH-007-002 | Recovery codes MUST be single-use and hashed at rest. |
| BR-AUTH-007-003 | MFA-required users MUST NOT obtain a session without a valid second factor. |
| BR-AUTH-007-004 | MFA resets MUST be audited and revoke sessions. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/auth/mfa/enroll` | Begin enrollment | Returns setup secret once |
| `POST /api/v1/auth/mfa/verify` | Confirm enrollment or sign-in code | Code |
| `POST /api/v1/auth/mfa/recovery-codes` | Regenerate codes | Re-authentication |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: TOTP/recovery helpers. Integration: enrollment and sign-in enforcement. API: validation and policy. E2E: enroll, sign in with code, recovery code, admin reset.

## 8. Dependencies

- AUTH-004 password recovery must not bypass MFA.
- AUDIT-002 for audit events.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** AUTH-007 — Multi-factor authentication; see repository modules and migrations.
- **Tests:** unit/integration/API MFA tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
