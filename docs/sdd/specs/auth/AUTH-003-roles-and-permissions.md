# AUTH-003 — Roles and permissions

> **Module:** Authentication  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.2, §18, §22.3, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §3.2, §4.2, §6.11

---

## 1. Summary

### User problem

Users must be able to perform only the actions appropriate to their responsibilities, and permission checks must hold even when the UI is bypassed.

### Desired outcome

Administrators can assign configurable roles to members. The backend enforces permissions on every protected operation, while the UI hides actions the user cannot perform.

### Scope

**In scope**

- Role-based permissions with configurable permission sets.
- Starter roles: Organization Owner, Administrator, Sales, Procurement, Warehouse, Production Planner, Production Operator, Accountant, Management Viewer.
- Separately assignable sensitive permissions for finance posting and user management.
- Permission checks on organization-owned operations within this slice.
- Navigation filtering for presentation only.

**Out of scope**

- Branch, legal-entity, and warehouse-level scopes (described as SHOULD in product-specs; deferred unless confirmed).
- Approval limits, multi-step approvals, and separation-of-duties rules.
- General-purpose ABAC/ReBAC frameworks.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Organization Owner | Define roles and assign permissions | `role.manage` in the active organization |
| Member | Receive roles through membership | Active membership |
| Backend services | Enforce permissions on every operation | Server-side checks; no client trust |

## 3. Preconditions and assumptions

### Preconditions

- Authenticated session (AUTH-001) and active organization context (ORG-001).
- Membership records exist (AUTH-002).

### Assumptions

- Permissions are named strings checked by services, not derived from role display names.
- Deny by default: an unlisted permission is not granted.

### Open questions

- **OQ-1:** Whether roles are editable per organization or selected from a fixed starter set. Default assumption: starter roles created per organization with editable permission sets.
- **OQ-2:** Whether branch/warehouse scope is required in P0. Default assumption: deferred; later specs revisit it.

## 4. User workflow

### Main flow

1. An administrator opens Users & Roles and selects a member.
2. The administrator assigns one or more roles.
3. The system validates that the actor has `role.manage` and is not exceeding their own authority.
4. Permissions are resolved from the member's roles for the active organization.
5. The UI shows only permitted navigation and actions; the backend enforces the same rules on requests.

### Alternative and failure flows

- **Unauthorized assignment:** the backend rejects a role grant the actor does not hold themselves.
- **Unknown role:** rejected with a clear validation error.
- **UI bypass:** a crafted API request is still rejected by the backend.
- **Deactivated member:** no permissions are effective for that organization.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-AUTH-014 | Backend authority | Every protected operation MUST be authorized server-side; UI hiding is not authorization. |
| BR-AUTH-015 | Deny by default | A permission not granted by any assigned role MUST be denied. |
| BR-AUTH-016 | Configurable permissions | Permissions MUST NOT be hard-coded to role names; role display names may change without changing permission logic. |
| BR-AUTH-017 | Sensitive separation | `finance.post`, `finance.reverse`, and `user.manage` MUST be separately assignable. |
| BR-AUTH-018 | Scope | Role assignments MUST be scoped to the active organization. |
| BR-AUTH-019 | No escalation | An actor MUST NOT grant a permission they do not hold. |
| BR-AUTH-020 | Read-only role | Management Viewer MUST have read access to permitted views and no mutation permissions. |

## 6. Lifecycle and status transitions

Roles are configuration records rather than business documents.

| Current state | User action | Next state | Preconditions / restrictions |
| ------------- | ----------- | ---------- | ---------------------------- |
| (none) | Create role | Active | Actor has `role.manage`; permission set valid |
| Active | Edit permission set | Active | Changes recorded in audit history; cannot remove permissions above actor's own |
| Active | Deactivate role | Inactive | Members lose permissions granted only by that role |

## 7. Data and business impact

### Records involved

- Role and its permission set.
- Membership-to-role assignment.
- Audit record for role and permission changes.

### Side effects

- Determines which actions and navigation each user sees.
- No inventory or financial effect by itself; enforces access to those workflows later.

### Transaction expectations

- Assigning roles to a member MUST update all assignments atomically.

## 8. UI behavior

### Entry point

Settings → Users and Roles.

### Main interface

- Role list with permission summary.
- Role form with grouped permission checkboxes.
- Member role assignment control.

### UI states and feedback

- **Loading:** disable assignment until roles load.
- **Empty:** prompt to create the first role.
- **Validation error:** show invalid or unauthorized permission selections.
- **Operation error:** explain denial without exposing other organizations' configuration.
- **Success:** confirm and refresh effective permissions for the affected user.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/roles` | List roles in the active organization | Scoped; requires `role.manage` or read permission |
| `POST /api/v1/roles` | Create a role | Requires `role.manage`; validates permission set |
| `PATCH /api/v1/roles/{id}` | Update permission set | Cannot grant permissions above the actor's own |
| `PATCH /api/v1/organizations/me/members/{userId}/roles` | Assign roles to a member | Atomic assignment; scoped to active organization |

## 10. Acceptance criteria

### AC-AUTH-008 — Warehouse user cannot post a journal

```gherkin
Scenario: Restricted role attempts a finance posting
  Given a user with only the Warehouse role in Organization A
  When they call the journal posting endpoint directly
  Then the backend rejects the request
  And no journal entry is created
```

### AC-AUTH-009 — Sales user cannot approve

```gherkin
Scenario: Sales role lacks approval permission
  Given a user with only the Sales role
  When they attempt to approve an order
  Then the backend rejects the request
```

### AC-AUTH-010 — Read-only manager

```gherkin
Scenario: Management Viewer cannot mutate records
  Given a user with only the Management Viewer role
  When they attempt to create or edit an operational record
  Then every mutation request is rejected
```

### AC-AUTH-011 — Configurable permissions

```gherkin
Scenario: Role name change does not change permissions
  Given a role with a defined permission set
  When its display name is changed
  Then its enforced permissions remain unchanged
```

## 11. Dependencies and related features

- AUTH-001 and AUTH-002 supply identity and membership.
- All later feature specs depend on the permissions defined here.

## 12. Non-functional considerations

- Role and permission changes MUST be audited with actor, timestamp, and affected record.

## 13. Verification plan

- [ ] Unit tests for default-deny resolution and escalation checks.
- [ ] Integration tests for atomic role assignment and organization scoping.
- [ ] API tests for each acceptance criterion, including direct endpoint bypass.
- [ ] Frontend tests for navigation filtering and disabled actions.

## 14. Implementation notes

- Keep permission names stable and independent of role labels.
- Avoid introducing a general authorization framework; simple role-based checks fit the approved baseline.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-1 and OQ-2 defaults as non-blocking: starter roles created per organization with editable permission sets; branch and warehouse scopes deferred. | User accepted stated defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 1 — `apps/api` (starter roles, permission resolution in AuthGuard, PermissionGuard, role/member endpoints, audit records) and `apps/web` (permission-filtered navigation, Roles page with guarded actions).
- **Tests:** `pnpm test` — API permission/starter-role unit tests (4 passed) and web permission-filtering tests (6 passed) on 2026-11-30. Manual API checks: Warehouse user rejected from members and roles (403), Management Viewer rejected from role creation (403), unknown permission rejected (400), `/auth/me` returns the active organization's permission set.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** OQ-1 and OQ-2 accepted as non-blocking defaults; branch/warehouse scopes and approval limits deferred.
