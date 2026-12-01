# MFG-003 — Material issue, consumption, and scrap

> **Module:** Manufacturing  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §12.4–12.6, §11.4, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.5

---

## 1. Summary

### User problem

Production must take materials out of stock against a specific work order while keeping planned requirements separate from actual consumption and wastage.

### Desired outcome

A production or warehouse user can issue materials to a released work order, record actual consumption and scrap with reasons, and see planned versus actual quantities.

### Scope

**In scope**

- Material issue against a work order: product, quantity, source warehouse, date, reference.
- Issuing creates `production_issue` stock movements and reduces on-hand atomically.
- Actual consumption recorded separately from planned consumption.
- Scrap quantity and reason recorded; traceable.
- Shortage handling: issue cannot exceed available stock.

**Out of scope**

- Automatic reservation of materials at release (optional; not implemented in P0).
- Backflushing and automatic consumption by output.
- Multiple source warehouses per issue in one action.
- Returns of unused materials (later adjustment slice).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Production Operator / Warehouse Officer | Issue materials and record consumption/scrap | `production.execute`, `inventory.issue` |
| Production Planner | View planned vs actual | `production.view` |

## 3. Preconditions and assumptions

### Preconditions

- Work order in RELEASED or IN_PROGRESS (or PARTIALLY_COMPLETED) with requirement snapshot (MFG-002).
- Stock balance and available quantity (INV-002/INV-005).

### Assumptions

- Material issue is separate from consumption: issuing moves stock; consumption records how much was actually used.
- Planned quantities are not decremented by consumption; actual values are tracked alongside.

### Open questions

- **OQ-MFG-003-1:** Must every issue be linked to a requirement component? Default assumption: yes for planned components; unplanned material issues require an explicit reason.
- **OQ-MFG-003-2:** Can scrap exceed consumed quantity? Default assumption: no.

## 4. User workflow

### Main flow

1. The operator opens a work order and selects Issue Material.
2. They choose a requirement component, quantity, source warehouse, and date.
3. The system validates available stock and creates a `production_issue` movement.
4. The operator records actual consumption and scrap with a reason.
5. Work-order detail shows planned, issued, consumed, and scrap quantities.

### Alternative and failure flows

- **Insufficient available stock:** rejected; no movement.
- **Work order not released/in progress:** rejected.
- **Consumption exceeds issued quantity:** rejected under default policy.
- **Scrap exceeds consumption:** rejected.
- **Invalid component:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-MFG-003-001 | Movement traceability | Every issue MUST create a `production_issue` movement linked to the work order. |
| BR-MFG-003-002 | Availability check | Issue MUST NOT exceed available stock. |
| BR-MFG-003-003 | Separation | Actual consumption MUST be stored separately from planned and issued quantities. |
| BR-MFG-003-004 | Scrap traceability | Scrap MUST be recorded with quantity and reason. |
| BR-MFG-003-005 | Consumption limit | Consumption MUST NOT exceed the issued quantity under the default policy. |
| BR-MFG-003-006 | Atomicity | Issue movement and balance update MUST succeed or fail together. |
| BR-MFG-003-007 | Organization scope | Issues and consumption MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

Material issue records are posted, not editable.

| Current state | Action | Next state | Preconditions |
| ------------- | ------ | ---------- | ------------- |
| Work order RELEASED/IN_PROGRESS | Issue material | Posted issue | Available stock |
| Posted issue | Edit/delete | Rejected | Immutability |
| Work order IN_PROGRESS | Record consumption/scrap | Updated actuals | Issue exists |

## 7. Data and business impact

### Records involved

- Material issue record and lines; stock movements; work-order actual consumption and scrap; audit entries.

### Side effects

- On-hand decreases; production cost accumulates from issued material cost.

### Transaction expectations

- Each issue's movement and balance update are atomic; consumption updates are atomic with the issue or recorded as separate immutable records.

## 8. UI behavior

### Entry point

Manufacturing → Work Orders → Issue Material; Material Issues list.

### Main interface

- Requirement table with planned, issued, consumed, scrap, and remaining.
- Issue form with component, quantity, warehouse, and date.
- Consumption/scrap form with reason and validation.

### UI states and feedback

- Loading, empty, insufficient-stock error, validation error, operation error, and success states.
- Confirm before posting; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/work-orders/:id/materials` | Requirements vs issued/consumed | Scoped |
| `POST /api/v1/work-orders/:id/material-issues` | Issue materials | Available stock; `production.execute` |
| `GET /api/v1/material-issues` | List issues | Filters |
| `POST /api/v1/work-orders/:id/consumption` | Record actual consumption and scrap | Does not exceed issued; scrap reason |

## 10. Acceptance criteria

### AC-MFG-003-001 — Issue material

```gherkin
Scenario: Issue a planned component
  Given a released work order requiring 10 boards
  And available stock of 12 boards
  When the operator issues 10 boards
  Then on-hand decreases by 10
  And a production_issue movement references the work order
```

### AC-MFG-003-002 — Insufficient stock

```gherkin
Scenario: Issue more than available
  Given available stock of 4 boards
  When the operator attempts to issue 10
  Then the request is rejected and no movement is created
```

### AC-MFG-003-003 — Consumption and scrap

```gherkin
Scenario: Record consumption and scrap
  Given 10 boards issued to a work order
  When the operator records 9 consumed and 1 scrapped with reason "cutting waste"
  Then planned, consumed, and scrap quantities are shown separately
```

## 11. Dependencies and related features

- MFG-002 work orders; INV-002 stock; INV-005 reservations (optional); MFG-004 output.

## 12. Non-functional considerations

- Decimal-safe quantities; traceability to work order and requirement.

## 13. Verification plan (test-first)

1. **Unit first:** consumption/scrap validation and planned-vs-actual helpers.
2. **Integration:** atomic issue posting, availability rejection, consumption limits, scrap traceability, org scoping.
3. **API:** permissions, validation, 400/403 responses.
4. **E2E:** work order → issue → consumption/scrap → stock ledger and work-order actuals.

## 14. Implementation notes

- Reuse the INV-002 outbound movement engine; do not duplicate stock arithmetic.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-MFG-003-1 and -2 defaults: issues link to requirement components; scrap cannot exceed consumption. | User accepted stated defaults at the S5 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 5 — `apps/api` material issues, consumption, and scrap with stock movements; `apps/web` issue/consumption forms.
- **Tests:** `pnpm test:all` on 2026-11-30 — 138 tests passed (35 API unit, 54 web unit, 25 integration, 19 API, 5 E2E). Manual checks: issue reduces stock with a production_issue movement, consumption/scrap recorded separately, and over-issue rejected.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the manufacturing workflow. Labor/overhead costing, routings, variants, and returns remain for later slices.
