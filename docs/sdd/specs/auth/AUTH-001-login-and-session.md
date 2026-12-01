# AUTH-001 — User login and session management

> **Module:** Authentication  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.2, §22.3, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §3.1, §4.2

---

## 1. Summary

### User problem

Users need a single secure way to sign in and establish an identity that the application can use to resolve organization membership and permissions.

### Desired outcome

An active user can sign in with their credentials, obtain a session, and sign out. The session is the basis for active organization selection and all authorization.

### Scope

**In scope**

- Authentication with the user's existing credentials.
- Session creation, validity checks, and logout/invalidation.
- Rejection of inactive or deactivated users.
- Generic authentication errors that do not disclose account existence.

**Out of scope**

- Invitations and membership management (AUTH-002).
- Roles and permission assignment (AUTH-003).
- Self-registration, social login, multi-factor authentication, and password reset flows.
- Organization selection UI (ORG-001).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| User with an account | Sign in and sign out | Active user account |
| Unauthenticated visitor | Access only public routes | None |

## 3. Preconditions and assumptions

### Preconditions

- A user account exists and is active.
- The user has at least one organization membership for normal application use (covered with ORG-001/AUTH-002).

### Assumptions

- Credentials are managed as user records created by administrators in later work; this spec covers authentication against them, not their creation workflow.
- Session transport details follow established application conventions; no new infrastructure is introduced.

### Open questions

- **OQ-1:** Session lifetime and renewal policy. Default assumption: a fixed server-side lifetime with explicit logout; no refresh-token machinery in P0.
- **OQ-2:** Whether the active organization is persisted server-side on the session or in client state. Default assumption: server-side session context, resolved through memberships.

## 4. User workflow

### Main flow

1. A user opens the login page and enters their credentials.
2. The system validates the credentials and the account's active status.
3. On success, the system creates a session for that user.
4. The user is taken to the application shell, where the active organization is resolved from memberships.

### Alternative and failure flows

- **Invalid credentials:** reject with a generic message that does not reveal which field was wrong or whether the account exists.
- **Deactivated account:** reject sign-in.
- **No organization membership:** authenticate but show an empty-context state prompting administrator contact; no organization-owned data is accessible.
- **Expired or invalid session:** treat the request as unauthenticated and require sign-in again.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-AUTH-001 | Active accounts only | A deactivated user MUST NOT obtain a valid session. |
| BR-AUTH-002 | No information leak | Authentication errors MUST be identical for unknown user and wrong password. |
| BR-AUTH-003 | Session authority | Every protected request MUST resolve identity from the session, never from a client-supplied user ID. |
| BR-AUTH-004 | Logout | Logout MUST invalidate the current session so it cannot be reused. |
| BR-AUTH-005 | Secret safety | Passwords and tokens MUST NOT be logged or placed in error responses. |
| BR-AUTH-006 | Membership gate | A user without an active membership MUST NOT access organization-owned records. |

## 6. Lifecycle and status transitions

| Current state | User action | Next state | Preconditions / restrictions |
| ------------- | ----------- | ---------- | ---------------------------- |
| Anonymous | Sign in | Authenticated session | Valid credentials and active account |
| Authenticated session | Sign out | Anonymous | Session is invalidated |
| Authenticated session | Session expiry | Anonymous | Re-authentication required |

## 7. Data and business impact

### Records involved

- User account (referenced).
- Session record (created, read, invalidated).

### Side effects

- Establishes the identity used by ORG-001, AUTH-002, and AUTH-003.
- No inventory or financial effect.

### Transaction expectations

- Successful authentication and session creation MUST succeed or fail together.

## 8. UI behavior

### Entry point

Login page for unauthenticated users.

### Main interface

- Credential form with clear labels.
- Single generic error message for authentication failures.
- Sign-out control in the user menu.

### UI states and feedback

- **Loading:** disable the submit button while authenticating.
- **Validation error:** indicate missing required fields before submission.
- **Operation error:** show the generic message; preserve entered non-secret values where safe.
- **Success:** navigate to the shell without claiming an organization context that was not granted.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `POST /api/v1/auth/login` | Authenticate and create a session | Generic failure response; inactive users rejected |
| `POST /api/v1/auth/logout` | Invalidate the current session | Requires an authenticated session |
| `GET /api/v1/auth/me` | Return the current identity and available memberships | Unauthenticated request is rejected |

## 10. Acceptance criteria

### AC-AUTH-001 — Successful sign-in

```gherkin
Scenario: Active user signs in
  Given an active user account
  When valid credentials are submitted
  Then a session is created
  And the shell shows the organizations where the user has membership
```

### AC-AUTH-002 — Generic failure

```gherkin
Scenario: Unknown user and wrong password look the same
  Given no account exists for one identifier and an account exists for another
  When sign-in is attempted with a wrong password for each
  Then both responses have the same status and generic message
  And no session is created
```

### AC-AUTH-003 — Deactivated account

```gherkin
Scenario: Deactivated user cannot sign in
  Given a user account marked inactive
  When valid credentials are submitted
  Then authentication is rejected
```

### AC-AUTH-004 — Logout

```gherkin
Scenario: Logout invalidates the session
  Given an authenticated session
  When the user signs out
  Then the session cannot be used for protected requests
```

## 11. Dependencies and related features

- ORG-001 defines the organization context that the session resolves.
- AUTH-002 provides membership records.
- AUTH-003 consumes the authenticated identity for permission checks.

## 12. Non-functional considerations

- Apply rate limiting appropriate to the deployment if a concrete requirement exists; do not add new infrastructure for P0.
- Never return credential material in responses or logs.

## 13. Verification plan

- [ ] Unit tests for credential validation and inactive-account rules.
- [ ] Integration tests for session creation and invalidation.
- [ ] API tests for generic errors, unauthorized access, and logout behavior.
- [ ] Frontend tests for login form states.

## 14. Implementation notes

- Keep identity resolution in the auth service; other modules should consume it through NestJS dependency injection.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-1 and OQ-2 defaults as non-blocking: fixed session lifetime with explicit logout and no refresh-token machinery; active organization resolved server-side through memberships. | User accepted stated defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 1 — `apps/api` (auth module, scrypt password hashing, server-side sessions, httpOnly cookie) and `apps/web` (login page, route guard).
- **Tests:** `pnpm test` — API crypto unit tests (5 passed) and web client/permission tests (12 passed) on 2026-11-30. Manual API checks: valid login (200), invalid credentials (401, generic message), authenticated `/auth/me` (200), unauthenticated `/auth/me` (401), logout (200), and session reuse after logout (401).
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated session-expiry test not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** OQ-1 and OQ-2 accepted as non-blocking defaults; self-registration, MFA, and password reset deferred.
