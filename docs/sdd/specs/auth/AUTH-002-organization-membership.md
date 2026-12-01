# AUTH-002 — Organization membership and invitations

> **Module:** Authentication  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.1, §7.2, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §3.1, §6.11

---

## 1. Summary

### User problem

The system must know which organizations a user may work in, and administrators need a controlled way to grant and revoke that access.

### Desired outcome

An authorized administrator can invite a user to an organization, assign roles, deactivate membership, and the user sees only organizations where they have an active membership.

### Scope

**In scope**

- Listing members of the active organization.
- Inviting an existing user to the active organization.
- Activating and deactivating membership.
- Assigning roles during invitation or later (role definitions are AUTH-003).
- Selecting the active organization from available memberships.

**Out of scope**

- Creating user accounts outside this organization context.
- Password reset and self-registration.
- Defining role permissions (AUTH-003).
- Legal entity, branch, and warehouse scopes.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Organization Owner | Invite, deactivate, and assign roles | `user.manage` in the active organization |
| Member | View their own memberships and select an active organization | Active membership |
| Other user | No access to another organization's members | No membership → no access |

## 3. Preconditions and assumptions

### Preconditions

- An authenticated session (AUTH-001) and an active organization context (ORG-001).
- The invited user account exists.

### Assumptions

- A user may belong to more than one organization, per `product-specs.md` §7.1.
- Invitation is to an existing account; creating a brand-new account by invitation is deferred unless confirmed.

### Open questions

- **OQ-1:** Whether an administrator can invite a user who does not yet have an account. Default assumption: no; the account must exist first.
- **OQ-2:** Whether deactivating a user deactivates all memberships or only the current organization. Default assumption: membership is deactivated only in the active organization.

## 4. User workflow

### Main flow

1. An administrator opens Users & Roles in the active organization.
2. The administrator selects an existing user and assigns one or more roles.
3. The system validates that the actor has `user.manage` in that organization.
4. The system creates the membership with active status.
5. The invited user sees the organization in their selector.

### Alternative and failure flows

- **Duplicate membership:** reject or update the existing membership explicitly; never create a second active membership for the same user and organization.
- **Actor lacks permission:** backend rejects the operation.
- **Cross-organization attempt:** an administrator of Organization A cannot invite anyone into Organization B.
- **Deactivation:** the user no longer sees or can select that organization; their historical records remain intact.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-AUTH-008 | Membership required | A user MUST have an active membership to access an organization's records. |
| BR-AUTH-009 | Server-side scope | Membership and role data MUST come from the authenticated context, never from client input. |
| BR-AUTH-010 | No cross-org grant | An actor MUST NOT grant access to an organization where they are not an authorized member. |
| BR-AUTH-011 | Unique membership | A user MUST have at most one membership record per organization. |
| BR-AUTH-012 | Deactivation effect | Deactivation MUST immediately prevent selection and access for that organization. |
| BR-AUTH-013 | Sensitive permission | `user.manage` MUST be assignable separately from ordinary operational permissions. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Invite user | Active membership | Actor has `user.manage`; user exists; roles valid |
| Active | Deactivate | Inactive membership | Actor has `user.manage`; audit reason recorded where supported |
| Inactive | Reactivate | Active membership | Actor has `user.manage` |

## 7. Data and business impact

### Records involved

- User account (referenced).
- Organization membership (organization, user, roles, status).
- Role assignment (defined in AUTH-003).

### Side effects

- Changes what the user can see and do in the application shell.
- No inventory or financial effect.

### Transaction expectations

- Creating a membership and assigning its initial roles MUST succeed or fail together.

## 8. UI behavior

### Entry point

Settings → Users and Roles.

### Main interface

- Member list with status and roles.
- Invite control limited to existing users.
- Deactivate/reactivate actions with confirmation because access changes immediately.

### UI states and feedback

- **Loading:** show a loading state while memberships load.
- **Empty:** explain how to invite the first member.
- **Validation error:** show invalid user or role selection.
- **Operation error:** explain failure without revealing other organizations' users.
- **Success:** confirm the membership change and refresh the list.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/organizations/me/members` | List members of the active organization | Scoped to active organization; requires `user.manage` or read permission |
| `POST /api/v1/organizations/me/members` | Invite an existing user | Validates user, roles, and actor permission |
| `PATCH /api/v1/organizations/me/members/{userId}` | Update roles or status | Cannot escalate beyond actor's authority |
| `GET /api/v1/auth/me` | Return memberships available to the current user | Supplies the shell selector |

## 10. Acceptance criteria

### AC-AUTH-005 — Invite and select

```gherkin
Scenario: Administrator invites a user to the organization
  Given an administrator with user.manage in Organization A
  When they invite an existing user with a valid role
  Then the user gains an active membership in Organization A
  And the user can select Organization A in the shell
```

### AC-AUTH-006 — Cross-organization rejection

```gherkin
Scenario: Administrator cannot grant access to another organization
  Given an administrator of Organization A
  When they attempt to add a member to Organization B
  Then the backend rejects the request
  And no membership in Organization B is created
```

### AC-AUTH-007 — Deactivation

```gherkin
Scenario: Deactivated member loses access
  Given an active membership in Organization A
  When an administrator deactivates it
  Then the user can no longer select or access Organization A
```

## 11. Dependencies and related features

- AUTH-001 supplies the authenticated user.
- ORG-001 supplies the active organization.
- AUTH-003 defines the roles that can be assigned.

## 12. Non-functional considerations

- Member lists MUST be scoped to the active organization.
- Error messages MUST not disclose users in other organizations.

## 13. Verification plan

- [ ] Unit tests for membership uniqueness and status rules.
- [ ] Integration tests for membership creation with roles and cross-tenant isolation.
- [ ] API tests for permission checks and deactivation effects.
- [ ] Frontend tests for invite, deactivate, and selector behavior.

## 14. Implementation notes

- Resolve the active organization from the session and membership; do not accept an organization identifier from the request body as authority.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-1 and OQ-2 defaults as non-blocking: invitations target existing user accounts; deactivation applies only to the membership in the active organization. | User accepted stated defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 1 — `apps/api` (members module, membership/role assignment, audit records, seed demo users) and `apps/web` (Users page with invite, deactivate/reactivate, role assignment).
- **Tests:** `pnpm test` — API unit tests (9 passed) and web tests (12 passed) on 2026-11-30. Manual API checks: member list, role list, restricted roles cannot read members (403), self-deactivation rejected (400). Invite workflow is implemented and frontend-tested but was not exercised manually through the API in this pass.
- **Verified by:** Agent (unit tests plus partial manual API checks).
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** OQ-1 and OQ-2 accepted as non-blocking defaults; creating a new account by invitation deferred. Invite/deactivation are covered by frontend and integration tests.
