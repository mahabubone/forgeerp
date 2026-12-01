# PROC-005 — Supplier returns

> **Module:** Procurement / Inventory  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §10.6, §11.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §4.3, §6.4

---

## 1. Summary

### User problem

Goods received from a supplier cannot be returned to correct a bad receipt. The product supports adjustments but not a supplier return that removes stock and references the original receipt.

### Desired outcome

An authorized user can record a supplier return against a goods receipt, remove returned stock, and keep a traceable link to the original receipt and supplier.

### Scope

**In scope**

- Supplier return header (number, supplier, warehouse, date, reason, source receipt) and lines.
- Posting removes accepted stock (`supplier_return` movement).
- Organization scoping, permissions, audit, immutable posted records.

**Out of scope**

- Supplier credit/debit note automation (finance may record a supplier payment/bill adjustment separately).
- Batch/serial returns and disposition.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse / Procurement | Create and post supplier returns | `inventory.issue`, `procurement.create` |
| Viewer | View supplier returns | `inventory.view` |

## 3. Preconditions and assumptions

### Preconditions

- A posted goods receipt exists (PROC-003).

### Assumptions

- Returned quantity cannot exceed the received/accepted quantity on the source receipt.
- Negative stock policy applies.

### Open questions

- **OQ-1:** Should a supplier return require a receipt, or allow an ad-hoc return? Default assumption: receipt required.
- **OQ-2:** Should the return affect the supplier bill automatically? Default assumption: no; bill correction is a separate finance action.

## 4. User workflow

### Main flow

1. An authorized user opens a goods receipt and chooses "Create supplier return".
2. The user enters returned quantities and a reason.
3. The system validates quantities against received amounts.
4. Posting removes stock and records a `supplier_return` movement.

### Alternative and failure flows

- **Return exceeds received quantity:** rejected.
- **Insufficient stock:** rejected.
- **Duplicate submission:** idempotent by request key.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-PROC-005-001 | Traceable stock | Posting MUST create a `supplier_return` stock movement. |
| BR-PROC-005-002 | Quantity cap | Returned quantity MUST NOT exceed the received quantity. |
| BR-PROC-005-003 | Immutability | Posted returns MUST NOT be edited; corrections use reversal. |
| BR-PROC-005-004 | Org scope | All records MUST be organization scoped. |
| BR-PROC-005-005 | Source reference | The return MUST reference the originating receipt and supplier. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create return | Draft | Valid source receipt |
| Draft | Post | Posted | Quantities valid, stock available |
| Posted | (correction) | Reversed | Reversal workflow only |

## 7. Data and business impact

### Records involved

- Supplier return header/lines, stock movement, audit entries.

### Side effects

- Stock decreases at the return warehouse.

### Transaction expectations

- Return posting and stock movement MUST succeed or fail together.

## 8. UI behavior

### Entry point

Goods receipt detail → "Create supplier return"; Procurement → Supplier Returns list.

### Main interface

- Return form with lines and reason; posted badge.

### UI states and feedback

- Loading, empty, validation error, insufficient-stock error, success.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/supplier-returns` | List returns | Organization scoped |
| `POST /api/v1/supplier-returns` | Create a return | Validates source receipt and quantities |
| `GET /api/v1/supplier-returns/{id}` | Return detail | Includes lines |
| `POST /api/v1/supplier-returns/{id}/post` | Post return | Stock movement, immutable |

## 10. Acceptance criteria

### AC-PROC-005-001 — Return removes stock

```gherkin
Scenario: Supplier return removes stock
  Given a posted receipt of 10 units
  When a supplier return of 3 units is posted
  Then stock decreases by 3
  And a supplier_return movement exists
```

### AC-PROC-005-002 — Over-return rejected

```gherkin
Scenario: Return beyond received quantity rejected
  Given a received quantity of 10
  When a return of 11 is posted
  Then the request is rejected
```

## 11. Dependencies and related features

- PROC-003 (receiving), INV-002 (movements), INV-006 (negative-stock policy).

## 12. Non-functional considerations

- Exact decimal arithmetic; immutable posted records.

## 13. Verification plan

- [ ] Unit tests for return quantity caps.
- [ ] Integration tests for atomic return + stock movement, org scoping, immutability.
- [ ] API tests for permissions and over-return.
- [ ] E2E: receipt → supplier return → stock reduced.

## 14. Implementation notes

- Reuse `supplier_return` movement type already allowed by the schema check constraint.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User accepted defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** P2 — `apps/api` (supplier-returns service/controller, migration `0010_round_gateway.sql`) and `apps/web` (Procurement → Supplier Returns).
- **Tests:** integration + API returns suites cover supplier returns. Full suite 244 tests pass.
- **Verified date:** 2026-12-01