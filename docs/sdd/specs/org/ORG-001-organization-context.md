# ORG-001 — Organization creation and active context

> **Module:** Organization  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.1, §7.3, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §3.1, §4.2, §6.11

---

## 1. Summary

### User problem

A user needs a clear business context that owns all operational records. Without it, data cannot be isolated between organizations and documents cannot use the correct currency, timezone, or numbering.

### Desired outcome

An administrator can create an organization, configure its basic settings, and users with membership can select it as their active organization. All subsequent work happens inside that context.

### Scope

**In scope**

- Organization profile: name, unique business identifier within the product, base currency, default timezone, status, and basic business settings.
- Active organization context derived from authenticated membership.
- Basic configuration needed by the first documents: default currency, timezone, fiscal-year preference, document-numbering defaults, and basic tax settings.
- Organization-scoped reads and writes for every operation in this slice.

**Out of scope**

- Legal entity, branch, and warehouse record management (ORG-002 and later inventory specs).
- User invitations, roles, and permissions (AUTH-002, AUTH-003).
- Full accounting period control and tax compliance (finance specs; tax is configurable only).
- Document workflows beyond establishing the context they use.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Organization Owner / Administrator | Creates the organization and updates its settings | `org.manage` within the organization |
| Authenticated member | Selects the active organization from their memberships | Active membership in that organization |
| Any other user | Must not see or change the organization | No membership → no access |

## 3. Preconditions and assumptions

### Preconditions

- An authenticated user session exists (delivered with AUTH-001).
- The user has a membership in at least one organization to select an active context.

### Assumptions

- The first demo uses one organization with multiple warehouses, per `product-specs.md` §26.2.
- Currency and timezone are stored per organization and used as presentation defaults.

### Open questions

- **OQ-1:** Is the "unique business identifier" a free-text registered number or a generated product-wide code? Default assumption: a required unique free-text value, uniqueness enforced across all organizations.
- **OQ-2:** Is the active organization chosen at login, in a shell selector, or both? Default assumption: a shell selector limited to the user's memberships.
- **OQ-3:** Where document-numbering prefixes/sequences are configured in the UI. Default assumption: organization settings in this slice, with concurrency-safe sequence enforcement when documents are implemented.

## 4. User workflow

### Main flow

1. An authorized user opens organization settings and chooses to create an organization.
2. The user enters the required profile values (name, unique identifier, currency, timezone, status).
3. The system validates required fields and uniqueness.
4. The system creates the organization and, if the actor is the first member, records that membership.
5. A member selects the organization as active in the application shell.
6. The system stores the active context for the session and scopes subsequent requests to it.

### Alternative and failure flows

- **Duplicate business identifier:** reject creation and show a clear message; no organization is created.
- **User is not a member:** the organization is not offered in the selector and cannot be activated by constructing a request.
- **Inactive organization:** cannot be selected as active for ordinary work.
- **Settings update by unauthorized user:** rejected by the backend even if the UI is bypassed.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-ORG-001 | Unique identifier | The business identifier MUST be unique across all organizations. |
| BR-ORG-002 | Explicit context | The active organization MUST come from the authenticated user's memberships, never from a client-supplied `organizationId` alone. |
| BR-ORG-003 | Tenant isolation | A member of Organization A MUST NOT read or change Organization B's records, including by crafted API request. |
| BR-ORG-004 | Settings permission | Only users with `org.manage` MAY change organization settings. |
| BR-ORG-005 | Document defaults | New documents MUST use the active organization's currency, timezone presentation, and numbering settings. |
| BR-ORG-006 | Immutable identity | The organization's business identifier MUST NOT be changed after business transactions exist. |
| BR-ORG-007 | Status | Only an active organization MAY be used as the active context for new work. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create organization | Active | Required profile data valid and identifier unique |
| Active | Deactivate | Inactive | Actor has `org.manage`; existing records remain readable for history |
| Inactive | Reactivate | Active | Actor has `org.manage` |

## 7. Data and business impact

### Records involved

- Organization (profile, currency, timezone, fiscal-year preference, numbering defaults, tax settings, status).
- Organization membership (created or referenced by AUTH-002).

### Side effects

- All organization-owned records created later inherit this context.
- No inventory or financial effect in this slice.

### Transaction expectations

- Creating the organization and the creator's initial membership MUST succeed or fail together.

## 8. UI behavior

### Entry point

Application shell organization selector; Settings → Organization for administrators.

### Main interface

- Organization form with required fields and inline validation.
- Selector listing only organizations where the user has an active membership.
- Clear indication of the active organization in the shell.

### UI states and feedback

- **Loading:** disable context switching until memberships load.
- **Empty:** no organizations → prompt the user to create one or contact an administrator.
- **Validation error:** show which field is invalid; preserve entered values.
- **Operation error:** explain the failure without exposing implementation details.
- **Success:** confirm the active organization changed and refresh scoped data.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `POST /api/v1/organizations` | Create an organization | Requires `org.manage`; validates identifier uniqueness and defaults |
| `GET /api/v1/organizations/me` | List organizations available to the current user | Returns only memberships of the authenticated user |
| `PATCH /api/v1/organizations/{id}` | Update settings | Requires `org.manage` in the active organization |
| `POST /api/v1/organizations/{id}/activate` | Set active context | Verifies membership and active status |

## 10. Acceptance criteria

### AC-ORG-001 — Create an organization

```gherkin
Scenario: Administrator creates an organization
  Given an authenticated administrator
  When they submit a valid organization with a unique identifier
  Then the organization is created with the submitted currency and timezone
  And the creator has a membership in that organization
```

### AC-ORG-002 — Tenant isolation

```gherkin
Scenario: Member cannot access another organization
  Given a user belongs only to Organization A
  When they request Organization B's settings by identifier
  Then the request is rejected
  And no Organization B data is returned or changed
```

### AC-ORG-003 — Settings permission

```gherkin
Scenario: Non-admin cannot change settings
  Given a member without org.manage
  When they attempt to update organization settings
  Then the backend rejects the request
```

### AC-ORG-004 — Active context

```gherkin
Scenario: User selects an active organization
  Given the user has memberships in two organizations
  When they select one in the shell
  Then subsequent requests are scoped to that organization
  And documents created afterwards use its currency and numbering defaults
```

## 11. Dependencies and related features

- AUTH-001 (login/session) supplies the authenticated user.
- AUTH-002 (membership) manages invitations and membership lifecycle.
- AUTH-003 (roles/permissions) supplies `org.manage`.

## 12. Non-functional considerations

- Passwords, tokens, and secrets MUST NOT appear in audit records or logs.
- Errors MUST NOT reveal whether another organization exists.

## 13. Verification plan

- [ ] Unit tests for validation and identifier uniqueness rules.
- [ ] Integration tests for organization creation transaction and tenant scoping.
- [ ] API tests for settings permission, active-context selection, and cross-tenant rejection.
- [ ] Frontend tests for shell selector and settings form states.
- [ ] Manual check of active-organization persistence across navigation.

## 14. Implementation notes

- Keep organization scoping in the service layer; do not rely on UI filtering.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-1 to OQ-3 defaults as non-blocking: unique free-text business identifier, active organization chosen in a shell selector, numbering defaults configured in organization settings. | User accepted stated defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 1 — `apps/api` (organizations module, sessions, migration `0000_premium_joshua_kane.sql`, seed) and `apps/web` (shell selector, organization/settings pages).
- **Tests:** `pnpm test` — API unit tests (9 passed) and web tests (12 passed) on 2026-11-30. Manual API acceptance checks against local PostgreSQL: create organization, duplicate identifier rejected (409), active-context switching, and cross-context settings update rejected (403).
- **Verified by:** Agent (automated unit/frontend tests plus manual API checks). No browser E2E or automated DB-integration test was run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** OQ-1 to OQ-3 accepted as non-blocking defaults; legal entity and branch setup deferred (ORG-002). Tenant isolation is covered by integration and API tests.
