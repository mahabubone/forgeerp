# INV-002 — Stock balances and movement history

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §11.1–11.7, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.4, §9.3

---

## 1. Summary

### User problem

Stock figures must be explainable. A single editable quantity cannot show why a balance changed or whether it is reliable.

### Desired outcome

Every stock change creates an immutable movement record. Users can inspect on-hand, reserved, available, and incoming quantities by product and warehouse, and reconcile a balance to its movement history.

### Scope

**In scope**

- Stock balance per product and warehouse: on-hand, reserved, available, weighted-average cost.
- Opening-balance posting: creates the first movement and balance atomically.
- Stock movement ledger with movement types, direction, quantity, unit cost, balance after, timestamp, actor, and source-document reference.
- Stock overview and product-stock detail queries with filters.
- Reconciliation of a stored balance to its movement history.
- Weighted-average cost calculation for inbound movements.

**Out of scope**

- Purchase receipts, sales deliveries, production issues/outputs, and transfers (later sprints create their own movements).
- Reservations and release (INV-005).
- Transfers, adjustments, and stock counts as user workflows.
- Batch/serial tracking and FIFO costing.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer | Post opening balances, inspect stock and ledger | `inventory.view`, `inventory.receive` for opening balance |
| Accountant / Management Viewer | Inspect stock, valuation, and ledger | `inventory.view` |
| Administrator | Configuration and exceptional corrections | `inventory.manage` |

## 3. Preconditions and assumptions

### Preconditions

- Warehouses from INV-001 and products/base units from S2 exist.
- Active organization from S1.

### Assumptions

- This slice's only inbound operation is an **opening balance**; other inbound movements arrive with their source documents in later sprints.
- `incoming` is shown as `0` in this slice because no open purchase or transfer documents exist yet; later sprints populate it from those documents. It is never added to on-hand or available.
- Weighted-average cost is the only P0 costing method.

### Open questions

- **OQ-INV-002-1:** Can an opening balance be posted more than once for the same product/warehouse? Default assumption: yes, each posting is a separate immutable movement.
- **OQ-INV-002-2:** Precision for weighted-average cost. Default assumption: 6 decimal places, computed with database numeric arithmetic or a decimal-safe helper, never JavaScript floats.

## 4. User workflow

### Main flow

1. A warehouse user opens Stock Overview and selects a product and warehouse.
2. To establish initial stock, they post an opening balance with quantity, optional unit cost, date, and reference.
3. The system creates a stock balance if needed, an `opening_balance` movement, and updates on-hand and average cost atomically.
4. The user sees the new on-hand, reserved (zero until reservations exist), available, and incoming values.
5. The user opens the movement ledger, filters by product/warehouse/date/type, and reconciles the balance to its movements.

### Alternative and failure flows

- **Negative quantity:** rejected; negative stock is disabled by default.
- **Inactive product or warehouse:** rejected for a new posting.
- **Concurrent updates:** balance changes MUST be serialized so two postings cannot overwrite each other.
- **Movement edit/delete attempt:** rejected; corrections use a compensating movement in a later slice.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-INV-002-001 | Movement for every change | Every posted stock change MUST create a movement record in the same transaction as the balance update. |
| BR-INV-002-002 | Immutable movements | Posted movements MUST NOT be edited or deleted. |
| BR-INV-002-003 | Quantity definitions | `available = on_hand - reserved`; incoming MUST NOT be included in either. |
| BR-INV-002-004 | No negative stock | An operation that would make on-hand negative MUST be rejected under the default policy. |
| BR-INV-002-005 | Concurrency safety | Concurrent balance updates MUST be serialized or use conditional updates; no silent overwrite. |
| BR-INV-002-006 | Source traceability | Each movement MUST retain its source document type/reference when one exists. |
| BR-INV-002-007 | Weighted average | Inbound cost MUST update average cost using decimal-safe arithmetic; outbound cost MUST NOT change it. |
| BR-INV-002-008 | Reconciliation | Stored on-hand MUST equal the sum of signed movement quantities for that product and warehouse. |
| BR-INV-002-009 | Organization scope | Balances and movements MUST be scoped to the active organization. |
| BR-INV-002-010 | No hard delete | A product or warehouse with movements MUST NOT be hard-deleted. |

## 6. Lifecycle and status transitions

Stock movements are posted records, not editable documents.

| Current state | User action | Next state | Preconditions / restrictions |
| ------------- | ----------- | ---------- | ---------------------------- |
| (none) | Post opening balance | Posted movement + balance | Valid product, warehouse, positive quantity |
| Posted | Edit/delete attempt | Rejected | Immutability rule BR-INV-002-002 |
| Posted | Correction | New compensating movement | Later slice; original unchanged |

## 7. Data and business impact

### Records involved

- Stock balance (organization, product, warehouse, on-hand, reserved, average cost).
- Stock movement (organization, product, warehouse, movement type, direction, quantity, unit cost, balance after, movement date, source type/reference, transfer reference, actor, created at).

### Side effects

- Inventory quantities and valuation change. No financial journal entry in this slice; finance integration comes with posting workflows.

### Transaction expectations

- Creating or updating a balance and writing its movement MUST succeed or fail together.
- Concurrency control MUST be inside the same transaction that reads the balance and writes the movement.

## 8. UI behavior

### Entry point

Inventory → Stock Overview; Product Stock Detail; Stock Movements.

### Main interface

- Stock overview table: product, warehouse, on-hand, reserved, available, incoming, cost, unit.
- Product stock detail: warehouse-by-warehouse balances and recent movements.
- Movement ledger with filters for product, warehouse, date range, and movement type.
- Opening-balance form with quantity, unit cost, date, and reference.

### UI states and feedback

- Loading, empty, no-results, validation error, operation error, and success states.
- Never present incoming as physical stock.
- Do not show a success state before the API confirms the posting.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/stock` | List stock balances | Filters by product/warehouse; scoped |
| `GET /api/v1/stock/products/:productId` | Product stock detail | Balances by warehouse plus recent movements |
| `POST /api/v1/stock/opening-balance` | Post an opening balance | Atomic balance + movement; positive quantity; `inventory.receive` |
| `GET /api/v1/stock-movements` | Filter movement ledger | Product, warehouse, date range, movement type |
| `GET /api/v1/stock-balances/:id/reconciliation` | Compare stored balance with movement sum | Returns stored, computed, and difference |

No PATCH or DELETE endpoints exist for movements.

## 10. Acceptance criteria

### AC-INV-002-001 — Opening balance creates a movement

```gherkin
Scenario: Post an opening balance
  Given an active product and warehouse with no stock
  When a warehouse user posts 10 units at unit cost 100
  Then on-hand is 10 and available is 10
  And an opening_balance movement for 10 is recorded with the same source reference
  And the balance reconciles to the movement history
```

### AC-INV-002-002 — Reserved versus available

```gherkin
Scenario: Reserve stock affects availability only
  Given a balance with on-hand 10 and reserved 3
  When stock overview is viewed
  Then available is 7
  And on-hand remains 10
```

### AC-INV-002-003 — Movement immutability

```gherkin
Scenario: Attempt to edit a posted movement
  Given a posted opening_balance movement
  When a user sends an update request for that movement
  Then the request is rejected
  And the movement is unchanged
```

### AC-INV-002-004 — Negative stock rejected

```gherkin
Scenario: Post a negative opening balance
  Given an active product and warehouse
  When a user posts a quantity of -1
  Then the request is rejected
  And no balance or movement is created
```

### AC-INV-002-005 — Concurrent posting

```gherkin
Scenario: Two postings at the same time
  Given a balance of 10 units
  When two users post 3 units each concurrently
  Then the final on-hand is 16
  And two movement records exist
```

## 11. Dependencies and related features

- INV-001 warehouses; S2 products and units; S1 organization and permissions.
- INV-005 reservations consume the reserved quantity on the same balance.
- Later sprints create movements from receipts, issues, deliveries, and transfers.

## 12. Non-functional considerations

- All quantities and costs MUST use PostgreSQL `numeric` and decimal-safe arithmetic.
- Movement history MUST be queryable by product, warehouse, date, and type without loading all records into the browser.

## 13. Verification plan (test-first)

1. **Unit first:** available calculation, movement direction and balance-after math, weighted-average formula, negative-stock rule.
2. **Integration:** atomic balance+movement writes, unique product/warehouse balance, immutability, reconciliation, date/type filters, and concurrent posting under a database lock or conditional update.
3. **API:** validation errors, `inventory.receive` permission, `inventory.view` read access, 400/403 responses, and no movement mutation endpoints.
4. **E2E:** opening balance → stock overview → movement ledger → reconciliation → reservation and release workflow.
5. Frontend tests for overview columns, incoming labeling, and ledger filters.

## 14. Implementation notes

- Use a transaction with a row lock or conditional update on the stock balance for every posting.
- Do not add a costing framework; weighted average only.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-INV-002-1 and -2 defaults as non-blocking: multiple opening balances are allowed as separate immutable movements; weighted-average cost uses 6 decimals with decimal-safe arithmetic. | User accepted stated defaults at the S3 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 3 — `apps/api` stock balances, immutable movement ledger, opening-balance posting, reconciliation, weighted-average math; `apps/web` Stock Overview, Product Stock Detail, and Stock Movements pages.
- **Tests:** `pnpm test:all` on 2026-11-30 — 95 tests passed (25 API unit, 44 web unit, 13 integration, 10 API, 3 E2E). Manual checks: opening balance creates a movement and balance atomically, exact decimal storage, reconciliation difference zero, negative quantity rejected, weighted-average cost, movement ledger filters, and movement immutability (404 on PATCH).
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the inventory workflow. No transfers, adjustments, or stock counts yet.
