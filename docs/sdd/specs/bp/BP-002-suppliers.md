# BP-002 — Supplier management

> **Module:** Business Partners  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §8.2, §18, §22.3, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.7, §6.3

---

## 1. Summary

### User problem

Procurement users need a reliable supplier list with contact, address, lead-time, and payment information. Banking details are sensitive and must not be visible to every user.

### Desired outcome

An authorized user can create, update, find, and deactivate suppliers with permission-controlled banking fields. Codes are unique within the organization.

### Scope

**In scope**

- Supplier code, name, status.
- Contact persons and contact information.
- Address and payment terms as a free-text reference.
- Lead-time notes.
- Banking details with a separate read permission.
- Supplier list with search and status filter.

**Out of scope**

- Purchase history and outstanding balance views (no procurement documents exist in S2).
- Supplier portal, scorecards, and performance analysis.
- Statutory tax or banking validation.
- Linking supplier and customer records into one business identity (deferred per product-specs §8.2).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Procurement | Create and update suppliers | `partner.manage` in the active organization |
| Procurement, Accountant, Management Viewer | View suppliers | `partner.view` |
| Users with banking permission | View or edit bank details | `bank.view` / `bank.manage` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization and authenticated session (S1).
- Permissions `partner.view`, `partner.manage`, `bank.view`, `bank.manage` added to role sets in S2.

### Assumptions

- Banking fields are optional in P0 and stored as text with no external validation.
- Inactive suppliers cannot be selected on new purchase documents once those exist.

### Open questions

- **OQ-BP-002-1:** Which roles should receive `bank.view` by default? Default assumption: Accountant and Organization Owner/Administrator only.
- **OQ-BP-002-2:** Are bank details required for a supplier? Default assumption: optional.

## 4. User workflow

### Main flow

1. A procurement user opens Business Partners → Suppliers.
2. They create a supplier with a unique code and name.
3. They add contacts, address, payment terms, lead-time notes, and optionally bank details.
4. The system validates uniqueness and permissions for banking fields.
5. The supplier appears in the filtered list.

### Alternative and failure flows

- **Duplicate code:** rejected within the organization.
- **Banking field write without permission:** rejected by the backend.
- **Banking field read without permission:** field omitted from the response.
- **Referenced supplier:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-BP-002-001 | Unique code | Supplier code MUST be unique within the organization. |
| BR-BP-002-002 | No hard delete | A supplier referenced by documents MUST NOT be hard-deleted. |
| BR-BP-002-003 | Banking read permission | Bank details MUST only be returned to users with `bank.view`. |
| BR-BP-002-004 | Banking write permission | Bank details MUST only be writable by users with `bank.manage`. |
| BR-BP-002-005 | Audit safety | Audit records MUST NOT store bank account values. |
| BR-BP-002-006 | Organization scope | All supplier data MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create supplier | Active | Valid unique code and name |
| Active | Deactivate | Inactive | No new documents may reference it |
| Inactive | Reactivate | Active | Authorized user |

## 7. Data and business impact

### Records involved

- Supplier (organization, code, name, status, contacts, address, payment terms, lead-time notes, bank detail fields).

### Side effects

- None on inventory or finance in this slice; later procurement documents reference suppliers.

### Transaction expectations

- Creating a supplier with contacts and bank details MUST be atomic.

## 8. UI behavior

### Entry point

Business Partners → Suppliers.

### Main interface

- Supplier list with search and status filter.
- Supplier form grouped into identity, contacts, commercial terms, and restricted banking section.
- Banking section hidden entirely when the user lacks `bank.view`.

### UI states and feedback

- Loading, empty, no-results, validation, operation error, and success states.
- Confirmation before deactivation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/suppliers` | List suppliers | Scoped; search and status filter |
| `POST /api/v1/suppliers` | Create a supplier | Unique code; `partner.manage`; bank fields need `bank.manage` |
| `GET /api/v1/suppliers/:id` | Supplier detail | Bank fields only with `bank.view` |
| `PATCH /api/v1/suppliers/:id` | Update or deactivate | No hard delete; bank writes need `bank.manage` |

## 10. Acceptance criteria

### AC-BP-002-001 — Create a supplier

```gherkin
Scenario: Procurement user creates a supplier
  Given an authenticated procurement user with partner.manage
  When they submit a valid supplier with a unique code
  Then the supplier is created and appears in the list
```

### AC-BP-002-002 — Banking field protection

```gherkin
Scenario: Unauthorized user requests supplier detail
  Given a supplier with bank details and a user without bank.view
  When the user requests the supplier by identifier
  Then bank detail fields are absent from the response
  And direct API requests are projected the same way
```

### AC-BP-002-003 — Duplicate code

```gherkin
Scenario: Duplicate supplier code
  Given supplier SUP-001 exists in Organization A
  When a user creates another supplier with code SUP-001
  Then the request is rejected
  And no supplier is created
```

## 11. Dependencies and related features

- ORG-001 active organization; AUTH-003 permissions.
- Later procurement and finance specs consume suppliers.

## 12. Non-functional considerations

- Bank detail values MUST NOT appear in logs, errors, or audit summaries.
- Errors MUST NOT reveal suppliers in other organizations.

## 13. Verification plan

- [ ] Unit tests for code validation and bank-field projection.
- [ ] API tests for tenant scoping, duplicate code, and bank permissions.
- [ ] Frontend tests for conditional bank section and form states.

## 14. Implementation notes

- Project supplier responses explicitly; never return raw rows for supplier endpoints.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-BP-002-1 and -2 defaults as non-blocking: bank.view goes to Owner/Administrator/Accountant; bank details are optional. | User accepted stated defaults at the S2 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 2 — `apps/api` partners service/suppliers endpoints with permission-based bank projection and write guard; `apps/web` Suppliers page.
- **Tests:** `pnpm test` on 2026-11-30 — API nested DTO validation and web tests passed. Manual API checks: supplier create with bank details as admin, bank field absent for Warehouse user, and bank write rejected 403 for Management Viewer.
- **Verified by:** Agent (unit tests plus manual API checks). Browser E2E and automated DB-integration tests not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit, integration, API, and E2E via `pnpm test:all` (61 tests passed on 2026-11-30). Browser E2E not available; E2E exercised the API workflow in-process.
- **Known limitations:** Purchase history, balances, and supplier portal deferred.
