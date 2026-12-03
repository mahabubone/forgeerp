# ForgeERP — Authentication & Account Lifecycle Operational Readiness Audit

> **Date:** 2026-12-03  
> **Scope:** Password lifecycle, account recovery, session management, and authentication operations for demo vs pilot readiness.  
> **Basis:** `docs/sdd/specs/auth/AUTH-001-login-and-session.md`, `AUTH-002-organization-membership.md`, `docs/product-specs.md` §5.1/§7, current auth API/schema, `.env.example`, staging guide.  
> **Note:** Read-only audit. No code changed.

---

## 1. Why these functions are absent

The omission was an explicit, approved scope decision:

- `AUTH-001` §1 **Out of scope** lists “self-registration, social login, multi-factor authentication, and **password reset flows**.”
- `AUTH-002` §3 **Out of scope** lists “password reset and self-registration,” and §3 assumption/OQ-1 states invitations target **existing** user accounts; creating a new account by invitation was deferred.
- `product-specs.md` §5.1 defines P0 organization/access as “organization profile, users, memberships, roles, permissions, **basic session management**” — not full account lifecycle.
- The demo seed intentionally creates fixed accounts with a known bootstrap password (`change-me`) so a reviewer can sign in immediately.

So the current build is correct against the agreed P0 scope. It is **not** complete for real-world pilot operation.

## 2. Current authentication state (evidence)

- API routes: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` only.
- Password hashing: scrypt with per-user salt (`apps/api/src/common/crypto.ts`).
- Sessions: server-side rows with `tokenHash`, `activeOrganizationId`, `expiresAt`, `revokedAt`; httpOnly, SameSite=lax cookie, 12-hour TTL; `secure` in production.
- User fields: `email`, `passwordHash`, `fullName`, `status`, timestamps. No password-change metadata, lockout fields, or recovery tokens.
- Membership admin exists (`/organizations/me/members`: invite existing user, change roles, deactivate/reactivate).
- No email/SMTP service or mail catcher in Docker Compose; no mail dependency.
- No auth-specific audit events (login success/failure, password change, reset, lockout) are recorded.
- Browser tests cover login validation/failure and logout invalidation, but no recovery/change flows exist to test.

## 3. Gap assessment against real-world operating demands

| ID | Gap | Real-world demand | Severity (pilot) |
| -- | --- | ----------------- | ---------------- |
| A-01 | No self-service **password change** | Routine hygiene, suspected compromise, periodic rotation | High |
| A-02 | No **forgot-password / reset link** flow | Users forget credentials; today an admin/engineer must intervene | High |
| A-03 | No email delivery capability | Reset links, invitations to new users, notifications, audit alerts | High |
| A-04 | No **admin-initiated password reset** | Help-desk recovery when a user cannot access their account | Medium |
| A-05 | No **forced password change** on first login or after reset | Bootstrap/demo accounts keep known passwords | High |
| A-06 | No password policy/rotation metadata | `users` has no `passwordChangedAt`, `mustChangePassword`, or history | Medium |
| A-07 | No **account creation by invitation** | New employees cannot be onboarded through the UI; account must pre-exist | High |
| A-08 | No email verification | No proof the invitee controls the address | Medium |
| A-09 | No failed-login lockout or per-account throttling | Brute-force/credential-stuffing exposure | High |
| A-10 | No session inventory / revoke-all-sessions | Lost device or compromise cannot terminate other sessions | Medium |
| A-11 | No MFA / 2FA | Elevated-risk roles rely on password alone | Medium–High |
| A-12 | No auth audit trail | Cannot answer “who logged in/failed/changed password/reset and when” | High |
| A-13 | Bootstrap password default `change-me` | Unsafe if used outside local demo | High |
| A-14 | No self-service profile update | User cannot update their own name/email | Low–Medium |

## 4. Readiness conclusion

- **Product demo:** ready. Seeded users and generic sign-in make the demo usable.
- **Pilot launch:** **not ready** on identity/access operations. A single forgotten password currently requires out-of-band engineering action; known bootstrap credentials remain valid; failed logins are unthrottled; and auth events are not auditable.

This is a product-capability gap, not a test gap. Do not close it with documentation alone.

## 5. Recommended slices (each needs its own spec + consent)

1. **AUTH-004 — Password lifecycle:** self-service change, admin reset, forced change flag, password metadata, policy. No email dependency for admin reset.
2. **AUTH-005 — Recovery & email:** forgot-password token flow, email service (local mail catcher in Compose), invite-new-account flow, email verification.
3. **AUTH-006 — Login hardening:** rate limiting/lockout, auth audit events, session list/revoke-all.
4. **AUTH-007 — MFA:** TOTP enrollment/verification for privileged roles.

## 6. Decision

- **Decision:** pending — no implementation authorized by this audit.
- **Owner:** User (scope + consent), Engineering (specs).
- **Note:** Treat as new product scope under the SDD gate; update `AGENTS.md`/architecture only if infrastructure (email, Redis-based throttling) is introduced.

---

No implementation work was performed as part of this audit.
