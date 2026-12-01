# ORG-002 — Branches and branch scoping

> **Module:** Organization  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §7.1, §7.2, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §3.1, §6.11

---

## 1. Summary

### User problem

The first release models one legal entity with multiple warehouses. Organizations that operate several branches cannot yet separate documents, stock, or role scopes by branch, and the data model does not distinguish an organization from a legal entity and a branch.

### Desired outcome

An administrator can configure branches for an organization, and documents and stock can optionally be associated with a branch. Roles can be scoped to branches for users who need it. The first demo still works with a single default branch.

### Scope

**In scope**

- Branch records: code, name, status, optional legal-entity reference.
- A default branch per organization, created with the organization.
- Optional branch association on warehouses and on branch-aware documents (sales orders, purchase orders, deliveries, receipts, invoices, bills, journals).
- Branch scoping for roles/memberships where a role is branch-limited.
- Organization-scoped, branch-filtered reads and writes; backend-authoritative scoping.

**Out of scope**

- Multiple legal entities with separate ledgers and consolidation.
- Intercompany transactions and transfer pricing.
- Statutory registration per branch.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Organization Owner / Administrator | Create and manage branches | `org.manage` |
| Branch-limited member | Work only within assigned branches | Membership scoped to branch + module permissions |
| Other members | See only permitted branches | Organization membership; branch filter |

## 3. Preconditions and assumptions

### Preconditions

- An organization exists (ORG-001).
- The user is authenticated with an active organization.

### Assumptions

- A single legal entity is used; a branch is a sub-unit of the organization.
- Existing documents without a branch are treated as belonging to the default branch.

### Open questions

- **OQ-1:** Should branch be mandatory on every document or optional with a default? Default assumption: optional, defaulting to the organization's default branch.
- **OQ-2:** Should branch scoping be enforced as a hard filter or a soft default? Default assumption: hard filter for branch-limited roles, default selection otherwise.
- **OQ-3:** Is a separate legal-entity table required now? Default assumption: no; store an optional legal-entity reference on the branch only.

## 4. User workflow

### Main flow

1. An administrator opens Settings → Branches and creates a branch (code, name, status).
2. The organization's default branch is created automatically at organization creation.
3. When creating branch-aware documents, the user selects a branch (defaults to the default branch).
4. A branch-limited member sees and acts only on their assigned branches.

### Alternative and failure flows

- **Duplicate branch code:** reject with a clear message.
- **Deactivate a branch with open documents:** warn; historical documents remain readable.
- **Branch-limited user requests another branch's data:** rejected by the backend.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-ORG-002-001 | Default branch | Every organization MUST have exactly one default branch. |
| BR-ORG-002-002 | Unique code | Branch codes MUST be unique within the organization. |
| BR-ORG-002-003 | Branch scoping | A branch-limited member MUST NOT read or change another branch's records. |
| BR-ORG-002-004 | Optional association | Branch association on documents MAY be optional and MUST default to the default branch. |
| BR-ORG-002-005 | Tenant isolation | Branch scoping MUST NOT weaken organization isolation. |
| BR-ORG-002-006 | Immutability | A branch code MUST NOT change after documents reference it. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create branch | Active | Valid code, unique within organization |
| Active | Deactivate | Inactive | `org.manage`; documents remain readable |
| Inactive | Reactivate | Active | `org.manage` |

## 7. Data and business impact

### Records involved

- Branch (organization, code, name, legal-entity reference, status, default flag).
- Branch membership/role scope.
- Branch reference columns on warehouses and branch-aware documents.

### Side effects

- New documents inherit the selected or default branch.
- No change to existing unassigned documents (treated as default branch).

### Transaction expectations

- Creating the default branch and the organization MUST succeed or fail together.

## 8. UI behavior

### Entry point

Settings → Branches; branch selector on branch-aware document forms.

### Main interface

- Branch list with create/deactivate actions.
- Branch selector defaulting to the default branch.

### UI states and feedback

- Loading, empty (only default branch), validation error, operation error, success.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/branches` | List branches | Organization scoped; branch-limited users see permitted branches |
| `POST /api/v1/branches` | Create a branch | Requires `org.manage`; unique code |
| `PATCH /api/v1/branches/{id}` | Update status/name | Requires `org.manage` |
| `GET /api/v1/organizations/me` | Include default branch | Extends ORG-001 response |

## 10. Acceptance criteria

### AC-ORG-002-001 — Default branch

```gherkin
Scenario: Organization has a default branch
  Given a newly created organization
  Then it has exactly one default branch
  And new documents default to that branch
```

### AC-ORG-002-002 — Branch isolation

```gherkin
Scenario: Branch-limited member cannot access another branch
  Given a member limited to Branch A
  When they request Branch B documents
  Then the request is rejected or filtered out
```

### AC-ORG-002-003 — Unique code

```gherkin
Scenario: Duplicate branch code rejected
  Given an existing branch code
  When an administrator creates another branch with the same code
  Then creation is rejected
```

## 11. Dependencies and related features

- ORG-001 (organization context), AUTH-003 (roles/permissions).
- Warehouse and document specs that gain an optional branch reference.

## 12. Non-functional considerations

- Branch scoping MUST be enforced in services, not only the UI.
- Errors MUST NOT reveal another organization's or branch's existence.

## 13. Verification plan

- [ ] Unit tests for branch code normalization and default-branch invariants.
- [ ] Integration tests for branch creation, uniqueness, and branch-scoped queries.
- [ ] API tests for permission and cross-branch rejection.
- [ ] Frontend tests for branch selector and settings form.
- [ ] E2E: create branch → create document on branch → branch-limited user scoping.

## 14. Implementation notes

- Add a nullable `branch_id` to warehouses and branch-aware documents; treat null as the default branch.
- Keep branch scoping additive so existing single-branch behavior is unchanged.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User accepted defaults at the approval gate. | User |
| 2026-12-01 | P1 enforces branch scoping on branches and warehouses; document-level branch assignment/filtering completes in P2. | Keep P1 a bounded, testable slice; the branch_id column is already present on documents. | Agent |
| 2026-12-01 | P2 stamps branch_id on all branch-aware documents and filters sales-order and purchase-order lists; remaining document list filters complete in P3. | Incremental, low-risk completion of branch scoping. | Agent |
| 2026-12-01 | P3 completes branch list filtering for deliveries, receipts, invoices, bills, and journals. | Branch scoping now applied across all branch-aware document lists. | Agent |

## 16. Completion record

- **Implemented in:** P1 — `apps/api` (branches module, migration `0009_conscious_typhoid_mary.sql`, default branch in organization/seed, `branch_id` on warehouses and documents, branch-limited membership scoping) and `apps/web` (Settings → Branches).
- **Tests:** 3 unit (branch-math), 5 integration (org-branches), 4 API (branch.api), 1 E2E (branch-workflow). Full suite 233 tests pass.
- **Verified date:** 2026-12-01
- **Known limitations:** None outstanding for branch scoping; all branch-aware document lists filter by branch.
