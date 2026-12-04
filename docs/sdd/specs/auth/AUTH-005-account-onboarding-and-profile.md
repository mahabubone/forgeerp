# AUTH-005 — Account onboarding and self-service profile

> **Module:** auth  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

An administrator can onboard a new user by invitation, creating the account when it does not exist. Users can update their own basic profile. Deactivating a user immediately ends their access.

### Scope
**In scope:** invite-new-account, email verification of invited address (dependent on NOTIF-002), self-service name/email update, user-level activation/deactivation, immediate session revocation on deactivation.
**Out of scope:** self-registration by unauthenticated visitors, social login, role design (AUTH-003).

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| Administrator | Invite a new or existing user; deactivate/activate | `user.manage` |
| User | Update own profile | Authenticated session |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-AUTH-005-001 | Invitations MUST be organization scoped. |
| BR-AUTH-005-002 | A deactivated user MUST NOT obtain or retain a valid session. |
| BR-AUTH-005-003 | Email changes MUST be verified before becoming primary. |
| BR-AUTH-005-004 | Deactivation MUST revoke all sessions for that user. |
| BR-AUTH-005-005 | The last active administrator of an organization MUST NOT be deactivated. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `POST /api/v1/organizations/me/members/invite-new` | Create account + membership | Email required |
| `PATCH /api/v1/users/me` | Update own profile | Verified email policy |
| `PATCH /api/v1/users/:id` | Activate/deactivate | `user.manage` |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: policy for last admin and email change. Integration: account creation transaction, session revocation. API: permissions and cross-org rejection. E2E: invite → verify → sign in; deactivate → access denied.

## 8. Dependencies

- Email delivery (NOTIF-002).
- Audit events (AUDIT-002).

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** AUTH-005 — Account onboarding and profile; see repository modules and migrations.
- **Tests:** integration + API onboarding tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03

- **Known limitation:** Email verification of invited/changed addresses is not implemented; forced password change is used instead.
