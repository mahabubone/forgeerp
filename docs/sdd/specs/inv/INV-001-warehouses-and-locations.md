# INV-001 — Warehouses and storage locations

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.3, §11.1, §11.2, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.4, §6.11

---

## 1. Summary

### User problem

Stock must be held somewhere specific. Without defined warehouses and locations, balances cannot be attributed, transferred, or inspected reliably.

### Desired outcome

An administrator can create warehouses with simple storage locations, and operational users can see the active organization's warehouses with clear status.

### Scope

**In scope**

- Warehouse: code, name, optional address, optional notes, active/inactive status.
- Storage location: code, name, parent warehouse, active/inactive status (one level only).
- Warehouse and location list/detail, with filters by status.
- Stock overview entry point uses active warehouses.

**Out of scope**

- Stock balances and movements (INV-002).
- Transfers, adjustments, and stock counts (later slices).
- Branch or legal-entity ownership of warehouses (deferred with ORG-002).
- Hierarchical location trees beyond one level.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Warehouse Officer | Create and update warehouses and locations | `inventory.manage` in the active organization |
| Warehouse, Procurement, Production, Sales, Accountant | View warehouses and locations | `inventory.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization context and authenticated session (S1).
- `inventory.view` / `inventory.manage` permissions added to role sets in S3.

### Assumptions

- The demo organization starts with two warehouses: Raw Materials and Finished Goods (seed data).
- A location belongs to exactly one warehouse; no nesting.

### Open questions

- **OQ-INV-001-1:** Is a warehouse code unique within the organization? Default assumption: yes.
- **OQ-INV-001-2:** Can a warehouse with stock history be deactivated? Default assumption: yes, but it cannot be selected for new receipts; historical records remain readable.

## 4. User workflow

### Main flow

1. An authorized user opens Settings → Warehouses and Locations.
2. They create a warehouse with a unique code and name.
3. They optionally add storage locations under that warehouse.
4. The system validates uniqueness and required fields.
5. Operational users can see the warehouse in stock overview selectors.

### Alternative and failure flows

- **Duplicate code:** rejected within the organization.
- **Inactive warehouse:** not selectable for new stock operations.
- **Warehouse referenced by balances:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-INV-001-001 | Unique warehouse code | Warehouse code MUST be unique within the organization. |
| BR-INV-001-002 | Unique location code | Location code MUST be unique within its warehouse. |
| BR-INV-001-003 | No hard delete | A warehouse or location with stock history MUST NOT be hard-deleted. |
| BR-INV-001-004 | Active-only use | Only active warehouses and locations MAY be used on new stock operations. |
| BR-INV-001-005 | Organization scope | All warehouse and location data MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create warehouse/location | Active | Valid unique code and name |
| Active | Deactivate | Inactive | No new stock operations; history remains readable |
| Inactive | Reactivate | Active | Authorized user |

## 7. Data and business impact

### Records involved

- Warehouse (organization, code, name, address, notes, status).
- Storage location (organization, warehouse, code, name, status).

### Side effects

- None on stock balances in this slice; later stock movements reference warehouses.

### Transaction expectations

- Creating a warehouse with its initial locations MUST be atomic.

## 8. UI behavior

### Entry point

Settings → Warehouses and Locations.

### Main interface

- Warehouse list with status filter; warehouse form grouped into identity, address, and status.
- Location list within a warehouse; location create/edit controls.

### UI states and feedback

- Loading, empty, no-results, validation error, operation error, and success states.
- Confirmation before deactivation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/warehouses` | List warehouses | Scoped; status filter |
| `POST /api/v1/warehouses` | Create a warehouse | Unique code; `inventory.manage` |
| `PATCH /api/v1/warehouses/:id` | Update or deactivate | No hard delete |
| `GET /api/v1/warehouses/:id/locations` | List locations | Scoped to warehouse and organization |
| `POST /api/v1/warehouses/:id/locations` | Create a location | Unique code within warehouse |
| `PATCH /api/v1/locations/:id` | Update or deactivate a location | No hard delete |

## 10. Acceptance criteria

### AC-INV-001-001 — Create a warehouse

```gherkin
Scenario: Warehouse officer creates a warehouse
  Given an authenticated warehouse officer with inventory.manage
  When they submit a warehouse with a unique code and name
  Then the warehouse is created and visible in the active organization
```

### AC-INV-001-002 — Duplicate code

```gherkin
Scenario: Duplicate warehouse code
  Given warehouse RAW exists in Organization A
  When a user creates another warehouse with code RAW in Organization A
  Then the request is rejected and no warehouse is created
```

### AC-INV-001-003 — Location scope

```gherkin
Scenario: Location belongs to one warehouse
  Given two warehouses in the active organization
  When a location is created under the first warehouse
  Then it appears only in that warehouse's location list
  And the same location code may be used in the second warehouse
```

## 11. Dependencies and related features

- ORG-001 active organization; AUTH-003 permissions.
- INV-002 consumes warehouses for stock balances and movements.

## 12. Non-functional considerations

- Errors MUST NOT reveal warehouses in other organizations.

## 13. Verification plan (test-first)

1. **Unit first:** warehouse/location code validation and status rules.
2. **Integration:** organization scoping, unique constraints, location parent scope, no hard delete.
3. **API:** validation, authorization, 400/403/409 responses, and response shape.
4. **E2E:** create warehouse → add location → list locations → deactivate warehouse in the workflow suite.
5. Frontend tests for warehouse and location form states.

## 14. Implementation notes

- Keep this slice to one location level; do not build a generic location tree.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-INV-001-1 and -2 defaults as non-blocking: warehouse codes are unique within an organization; warehouses with stock history may be deactivated but not hard-deleted. | User accepted stated defaults at the S3 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 3 — `apps/api` warehouses/locations module and migration 0002; `apps/web` Warehouses and Locations page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 95 tests passed (25 API unit, 44 web unit, 13 integration, 10 API, 3 E2E). Manual checks: warehouse/location create, duplicate code 409, scoped location list, cross-organization update 403, and permission denial 403.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the inventory workflow. No transfers, adjustments, or stock counts yet.
