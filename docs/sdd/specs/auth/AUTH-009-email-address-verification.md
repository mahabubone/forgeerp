# AUTH-009 — Email address verification

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational partial closure)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-plan.md`](../../../sdd/operational-readiness-plan.md)

---

## 1. Summary

Invited and self-changed email addresses are verified before becoming primary, using single-use, time-limited tokens delivered by email.

### Scope
**In scope:** verification tokens, invitation verification, change-email verification, resend endpoint, enforcement that unverified addresses cannot be used for password reset, audit events.
**Out of scope:** self-registration, email ownership proof for existing seeded demo users.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Invited user | Verify address | Token from email |
| Authenticated user | Change and verify address | Session + token |
| System | Deliver token | Email service |

## 3. Open questions

- **OQ-1:** Exact thresholds/retention/cadence to be confirmed at approval gate; defaults are stated in rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-009-001 | Tokens MUST be single-use, hashed, and expire within 24 hours. |
| BR-AUTH-009-002 | Unverified addresses MUST NOT receive password-reset links. |
| BR-AUTH-009-003 | Verification responses MUST NOT disclose account existence. |
| BR-AUTH-009-004 | Email change MUST revoke existing sessions. |

## 5. REST API / operational interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/auth/email/verify` | Confirm token | Single-use |
| `POST /api/v1/auth/email/resend` | Resend token | Generic response |

## 6. Acceptance criteria

- Happy path and important failure cases pass at unit, integration, API, and E2E/worker levels.
- No secrets, raw IPs, or credentials appear in logs, responses, or audit records.
- Organization scoping and permissions enforced server-side where applicable.

## 7. Verification plan (test-first)

Unit: token/expiry helpers. Integration: verification, reset exclusion, session revocation. API: generic responses. E2E: invite → verify → sign in.

## 8. Dependencies

- AUTH-005 onboarding/profile.
- NOTIF-002 email delivery.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** n
- **Verified date:** 2026-12-04
