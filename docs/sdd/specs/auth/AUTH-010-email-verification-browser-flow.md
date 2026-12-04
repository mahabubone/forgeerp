# AUTH-010 — Email verification browser flow

> **Module:** Auth  
> **Status:** Verified  
> **Priority:** Follow-up slice  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-04  
> **Related:** [`AUTH-009`](./AUTH-009-email-address-verification.md), [`partials-closure-plan.md`](../../../sdd/partials-closure-plan.md), [`next-slices-plan.md`](../../../sdd/next-slices-plan.md)

---

## 1. Summary

AUTH-009 verifies email addresses server-side but provides no browser flow: recipients receive a raw token and must call the API manually. This slice adds a `/verify-email` page that consumes the token from a link in the verification email, plus a resend control for signed-in users.

### Scope

**In scope:** verification link in the email template, `/verify-email?token=…` page with success/invalid/expired states, resend control on the email settings page for authenticated users, browser tests.

**Out of scope:** self-registration, automatic sign-in after verification, changing the server-side token rules, token delivery by SMS.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Invited user | Open verification link | Token from email; no session required |
| Authenticated user | Resend verification for a changed address | Active session |
| System | Deliver link and confirm token | Email service / auth service |

## 3. Open questions

- **OQ-1:** After success, default redirect is `/login`; confirm at approval.
- **OQ-2:** Resend control visibility on `/settings/email` for users whose address is already verified; default: hide it.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-010-001 | The verification email MUST contain a link to `${WEB_ORIGIN}/verify-email?token=…`, not only a raw token. |
| BR-AUTH-010-002 | The browser flow MUST call the existing single-use `POST /auth/email/verify`; it MUST NOT implement separate verification logic. |
| BR-AUTH-010-003 | Invalid, expired, and already-used tokens MUST show the same generic failure message and MUST NOT reveal whether an account exists. |
| BR-AUTH-010-004 | A successful verification MUST NOT sign the user in automatically. |
| BR-AUTH-010-005 | Resend MUST be available only to authenticated users and MUST return a generic response. |
| BR-AUTH-010-006 | Tokens MUST NOT be logged, stored in analytics, or echoed in page titles. |

## 5. REST API / user interface

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/auth/email/verify` | Confirm token | Existing AUTH-009 rules |
| `POST /api/v1/auth/email/resend` | Resend token | Active session, generic response |
| `/verify-email?token=…` | Browser confirmation | Missing token shows generic failure |
| `/settings/email` | Resend control | Authenticated, unverified address |

## 6. Acceptance criteria

- An invited user can complete verification by opening the email link and then signing in.
- Invalid, expired, reused, and missing tokens produce a safe failure state with no account disclosure.
- Resend works for a signed-in user with a changed, unverified address.
- Token values never appear in logs, analytics, or error messages.

## 7. Verification plan (test-first)

- Unit: verification-link builder and token handling.
- Web unit: page states for success, failure, and missing token.
- API: reuse existing AUTH-009 endpoint tests.
- Browser E2E: invalid token rejection and valid token confirmation followed by sign-in.

## 8. Dependencies

- AUTH-009 verification service and endpoints.
- NOTIF-002 delivery templates.
- Shared UI components and TanStack Router patterns.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-04 | Accepted stated defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** Commit pending on `dev`
- **Tests:** unit (web VerifyEmailPage), API (/auth/me verification status), 2 browser tests
- **Verified date:** 2026-12-04
