# MFG-002 — Work order creation and release

> **Module:** Manufacturing  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §12.4–12.7, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.5, §8.4

---

## 1. Summary

### User problem

Production must plan a quantity of a finished product, know the materials required, see shortages before starting, and retain the BOM revision even when the BOM later changes.

### Desired outcome

A planner can create a work order from an active BOM revision, see calculated material requirements and shortages, release it, and track its progress through explicit states.

### Scope

**In scope**

- Work order header: number, finished product, planned quantity, BOM revision, planned dates, source/output warehouses, status, notes.
- Material requirement calculation from BOM quantities, work-order quantity, and scrap percentage.
- Availability display and shortage warnings before release.
- Explicit states: DRAFT → RELEASED → IN_PROGRESS → PARTIALLY_COMPLETED → COMPLETED → CLOSED, plus ON_HOLD/CANCELLED.
- Snapshot of BOM revision and requirements at release.

**Out of scope**

- Auto-reservation of materials at release (materials are issued in MFG-003; reservation is optional).
- Finite-capacity scheduling, routings, and work centers.
- Multiple output products or by-products.
- Reopening completed work orders.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Production Planner | Create, release, hold, cancel work orders | `production.plan`, `production.view` |
| Production Operator | View assigned work orders and record progress | `production.view`, `production.execute` |
| Warehouse | View material requirements | `production.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active BOM revision (MFG-001), active product and warehouses (S2/S3), stock balances for availability.

### Assumptions

- Requirements are calculated as `component quantity × work-order quantity × (1 + scrap%)`, rounded to 6 decimals.
- Availability is checked against on-hand minus reserved in the source warehouse.
- Release does not reserve stock; MFG-003 issues materials.

### Open questions

- **OQ-MFG-002-1:** Are planned start/due dates required? Default assumption: optional.
- **OQ-MFG-002-2:** Is output tolerance configurable? Default assumption: no in P0; output cannot exceed planned quantity.

## 4. User workflow

### Main flow

1. A planner creates a work order and selects a product, planned quantity, and active BOM revision.
2. The system calculates required components and shows availability/shortages.
3. The planner releases the work order; the revision and requirements are snapshotted.
4. The operator moves it to IN_PROGRESS when work begins.
5. Progress updates move it to PARTIALLY_COMPLETED or COMPLETED; CLOSED after review.

### Alternative and failure flows

- **Inactive BOM/product/warehouse:** rejected.
- **Release with shortages:** allowed only with an explicit acknowledgement, or rejected under default policy.
- **Invalid status transition:** rejected.
- **Editing a released work order's product/quantity/BOM:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-MFG-002-001 | Valid BOM | A released work order MUST reference an Active BOM revision at release time. |
| BR-MFG-002-002 | Snapshot | Release MUST snapshot the BOM revision and calculated requirements. |
| BR-MFG-002-003 | Explicit states | Status changes MUST use defined actions. |
| BR-MFG-002-004 | Shortage visibility | Shortages MUST be shown before release; release with shortages requires explicit acknowledgement. |
| BR-MFG-002-005 | No arbitrary edits | Released/completed work orders MUST NOT have their product, quantity, or BOM changed. |
| BR-MFG-002-006 | Organization scope | Work orders MUST be scoped to the active organization. |
| BR-MFG-002-007 | Unique number | Work-order numbers MUST be unique and concurrency-safe. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Release | RELEASED | Active BOM; shortages acknowledged if any |
| RELEASED | Start | IN_PROGRESS | Actor authorized |
| IN_PROGRESS | Hold | ON_HOLD | Reason recorded |
| ON_HOLD | Resume | IN_PROGRESS | — |
| IN_PROGRESS | Partial output | PARTIALLY_COMPLETED | Output recorded (MFG-004) |
| IN_PROGRESS/PARTIALLY_COMPLETED | Complete | COMPLETED | Output recorded |
| COMPLETED | Close | CLOSED | No open issues |
| DRAFT/RELEASED | Cancel | CANCELLED | No posted consumption/output |

## 7. Data and business impact

### Records involved

- Work order header and requirement snapshots; links to BOM revision; audit entries.

### Side effects

- None on stock until material issue or output posting.

### Transaction expectations

- Release and requirement snapshot MUST be atomic.

## 8. UI behavior

### Entry point

Manufacturing → Work Orders.

### Main interface

- List with status filters; detail with header, requirements, availability/shortage, consumption, output, and history.
- Form with product, planned quantity, BOM revision, dates, and warehouses.
- Actions release, start, hold/resume, complete, close, cancel.

### UI states and feedback

- Loading, empty, validation error, shortage warning, operation error, and success states.
- Confirm before cancel/hold; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/work-orders` | List | Status/product filters |
| `POST /api/v1/work-orders` | Create draft | Product, quantity, BOM revision |
| `GET /api/v1/work-orders/:id` | Detail | Requirements, availability, consumption, output |
| `POST /api/v1/work-orders/:id/release` | Release | Snapshot + shortage acknowledgement |
| `POST /api/v1/work-orders/:id/start` | Start | RELEASED only |
| `POST /api/v1/work-orders/:id/hold` | Hold | Reason |
| `POST /api/v1/work-orders/:id/resume` | Resume | ON_HOLD only |
| `POST /api/v1/work-orders/:id/close` | Close | COMPLETED only |
| `POST /api/v1/work-orders/:id/cancel` | Cancel | No posted effects |

## 10. Acceptance criteria

### AC-MFG-002-001 — Create and release

```gherkin
Scenario: Release a work order
  Given an active BOM revision for 1 desk requiring 2 boards
  When a planner creates a work order for 5 desks and releases it
  Then the requirement snapshot shows 10 boards
  And the work order status is RELEASED
```

### AC-MFG-002-002 — Shortage visibility

```gherkin
Scenario: Release with insufficient stock
  Given a requirement of 10 boards and available stock of 4
  When release is attempted without acknowledgement
  Then the request is rejected and the shortage is shown
```

### AC-MFG-002-003 — Revision retention

```gherkin
Scenario: BOM revision changes after release
  Given a released work order using revision R1
  When a new BOM revision R2 becomes active
  Then the work order still uses R1 and its original requirements
```

## 11. Dependencies and related features

- MFG-001 BOMs; MFG-003 issues/consumption; MFG-004 output; INV-002 stock.

## 12. Non-functional considerations

- Requirements use decimal-safe arithmetic; numbers are concurrency-safe.

## 13. Verification plan (test-first)

1. **Unit first:** requirement calculation with scrap and shortage detection.
2. **Integration:** release snapshot, one-active-BOM selection, state transitions, org scoping, and concurrency-safe numbering.
3. **API:** validation, permissions, 400/403/409 responses.
4. **E2E:** BOM → work order → shortage warning → release → start → consumption/output.

## 14. Implementation notes

- Store requirement snapshots on release rather than recomputing from mutable BOM data.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-MFG-002-1 and -2 defaults: planned dates are optional and there is no output tolerance in P0. | User accepted stated defaults at the S5 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 5 — `apps/api` work-order lifecycle, requirement snapshots, shortage checks, and numbering; `apps/web` Work Orders page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 138 tests passed (35 API unit, 54 web unit, 25 integration, 19 API, 5 E2E). Manual checks: requirement calculation, release snapshot, shortage acknowledgement, state transitions, and unique numbering.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the manufacturing workflow. Labor/overhead costing, routings, variants, and returns remain for later slices.
