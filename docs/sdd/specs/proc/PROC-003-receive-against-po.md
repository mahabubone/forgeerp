# PROC-003 — Receive goods against a purchase order

> **Module:** Procurement  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.5, §10.6, §10.8, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §9.1

---

## 1. Summary

### User problem

Receiving without linking to the purchase order leaves no reliable view of what is outstanding and makes later bill matching impossible.

### Desired outcome

A goods receipt can reference a purchase order; each received line is allocated to an order line, remaining quantities are updated, and receipts cannot exceed the outstanding quantity under the P0 rule.

### Scope

**In scope**

- Linking a goods receipt header to an approved/sent purchase order.
- Allocating receipt lines to order lines.
- Ordered, received, rejected, and remaining quantity views on the purchase order.
- Rejecting receipts beyond remaining quantity (no tolerance in P0).
- Ability to create multiple partial receipts per order.
- Visibility of linked receipts on the order detail.

**Out of scope**

- The generic goods receipt document and stock posting engine (INV-003).
- Quality-inspection workflow and authorized tolerance configuration.
- Supplier bill creation and matching (PROC-004).
- Automatic receipt creation from supplier documents.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer | Create/post receipts against a PO | `inventory.receive` |
| Procurement Officer | View outstanding quantities | `procurement.view` |

## 3. Preconditions and assumptions

### Preconditions

- An APPROVED or SENT purchase order with lines (PROC-002).
- Goods receipt engine from INV-003.

### Assumptions

- Each receipt line maps to exactly one purchase order line; splitting one received line across multiple order lines is not supported in P0.
- Rejected quantity does not count toward remaining quantity.

### Open questions

- **OQ-PROC-003-1:** Should a purchase order in APPROVED (not yet SENT) be receivable? Default assumption: yes.
- **OQ-PROC-003-2:** Is tolerance configurable? Default assumption: no in P0; strict remaining-quantity limit.

## 4. User workflow

### Main flow

1. A warehouse user starts a goods receipt and selects a purchase order.
2. The system loads eligible order lines with remaining quantities.
3. The user enters received/accepted/rejected quantities per line and unit costs.
4. The system validates that accepted quantity does not exceed remaining quantity.
5. Posting the receipt (INV-003) updates stock and the order's received/remaining quantities in the same transaction.

### Alternative and failure flows

- **Order not approved/sent:** rejected.
- **Quantity exceeds remaining:** rejected with the remaining quantity shown.
- **Receipt for a cancelled/closed order:** rejected.
- **Posting failure:** no receipt, movement, or order quantity change.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-PROC-003-001 | PO reference | A PO-linked receipt MUST reference a valid approved/sent order. |
| BR-PROC-003-002 | Remaining limit | Accepted quantity MUST NOT exceed remaining order quantity. |
| BR-PROC-003-003 | Multiple receipts | An order MAY have multiple posted receipts. |
| BR-PROC-003-004 | Atomic update | Receipt posting, stock effects, and order received quantities MUST succeed or fail together. |
| BR-PROC-003-005 | Status update | First posting moves SENT/APPROVED to PARTIALLY_RECEIVED; full receipt moves to RECEIVED. |
| BR-PROC-003-006 | Organization scope | Orders and receipts MUST be in the same active organization. |

## 6. Lifecycle and status transitions

The purchase order transitions are defined in PROC-002. This spec only triggers:

| Current status | Event | Next status | Preconditions |
| -------------- | ----- | ----------- | ------------- |
| APPROVED / SENT | Partial receipt posted | PARTIALLY_RECEIVED | Remaining quantity > 0 |
| APPROVED / SENT / PARTIALLY_RECEIVED | Full receipt posted | RECEIVED | Remaining quantity = 0 |

## 7. Data and business impact

### Records involved

- Purchase order header/lines; goods receipt header/lines; receipt-to-order-line allocation; stock movements.

### Side effects

- Stock increases (INV-003); order received/remaining quantities change.

### Transaction expectations

- Receipt posting and order quantity updates MUST be in one database transaction with the stock balance update.

## 8. UI behavior

### Entry point

Goods Receipt form: choose purchase order; Purchase Order detail: Create Receipt action.

### Main interface

- Order line table showing ordered, received, rejected, and remaining quantities.
- Receipt line editor pre-filled with remaining quantities.
- Clear error when a quantity exceeds remaining.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Show remaining quantity next to each input; confirm before posting.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/purchase-orders/:id/receivables` | Eligible lines with remaining quantities | Scoped; approved/sent/received orders |
| `POST /api/v1/goods-receipts` with `purchaseOrderId` | Create PO-linked draft | Order must be eligible; lines map to order lines |
| `POST /api/v1/goods-receipts/:id/post` | Post receipt | Validates remaining quantities atomically |
| `GET /api/v1/purchase-orders/:id/receipts` | Linked receipts | Scoped |

## 10. Acceptance criteria

### AC-PROC-003-001 — Partial receipt

```gherkin
Scenario: Receive part of an order
  Given an order line of 10 units with 0 received
  When a receipt of 4 accepted units is posted
  Then the order shows received 4 and remaining 6
  And the order status is PARTIALLY_RECEIVED
```

### AC-PROC-003-002 — Exceeding remaining quantity

```gherkin
Scenario: Receive more than outstanding
  Given an order line of 10 units with 8 received
  When a receipt of 3 accepted units is attempted
  Then the request is rejected
  And no stock movement or receipt is created
```

### AC-PROC-003-003 — Multiple receipts complete an order

```gherkin
Scenario: Two receipts fulfill an order
  Given an order line of 10 units
  When a receipt of 4 and later a receipt of 6 are posted
  Then the order status is RECEIVED and remaining is 0
```

## 11. Dependencies and related features

- PROC-002 purchase orders; INV-003 goods receipt; INV-002 stock engine; PROC-004 bill matching.

## 12. Non-functional considerations

- Concurrency: simultaneous receipts against the same order MUST NOT exceed remaining quantity; use a transaction and row lock or conditional update.

## 13. Verification plan (test-first)

1. **Unit first:** remaining quantity and status transition rules.
2. **Integration:** multiple partial receipts, exceeding-quantity rejection, concurrent receipts, atomic stock and order updates, and org scoping.
3. **API:** validation, permissions, 400/403/409 responses, and linked receipt visibility.
4. **E2E:** approve order → partial receipt → remaining visible → second receipt → order RECEIVED.

## 14. Implementation notes

- Store the allocation on the receipt line rather than mutating a standalone quantity field on the order.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-PROC-003-1 and -2 defaults: approved orders are receivable and there is no receipt tolerance in P0. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` PO allocation on receipt posting and order received/remaining updates; `apps/web` receipt form using receivables.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: partial receipt updates order status and remaining quantity; over-receipt rejected 400.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
