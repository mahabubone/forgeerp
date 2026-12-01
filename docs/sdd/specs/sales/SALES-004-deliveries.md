# SALES-004 — Delivery and fulfillment

> **Module:** Sales  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §9.3, §9.5, §9.7, §11.4, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.2, §8.5

---

## 1. Summary

### User problem

Confirmed orders must be fulfilled in full or partial deliveries, with stock leaving the warehouse traceably and outstanding quantities visible.

### Desired outcome

A warehouse user can create and post deliveries against a confirmed order, reduce on-hand through `sales_issue` movements, consume the related reservations, and see delivered and remaining quantities.

### Scope

**In scope**

- Delivery header: number, sales order, warehouse, delivery date, source reference, status.
- Lines: order line, product, quantity, unit.
- Draft → Posted lifecycle; posting creates stock movements and updates order fulfillment.
- Partial and complete delivery; delivered/remaining visibility.
- Reservation consumption/release on posting.

**Out of scope**

- Invoicing and receipts (S7).
- Returns and credit notes.
- Delivery tolerance beyond ordered quantity.
- Picking/packing and carrier integration.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer | Create and post deliveries | `inventory.issue`, `sales.view` |
| Sales Executive | View delivery status | `sales.view` |
| Accountant | View delivered quantities for billing | `sales.view` |

## 3. Preconditions and assumptions

### Preconditions

- Sales order CONFIRMED or PARTIALLY_FULFILLED (SALES-002), reservations active (SALES-003), stock available.

### Assumptions

- Delivery quantity per line cannot exceed the remaining order quantity.
- Posting consumes the matching reservation quantity; if no reservation exists, available stock is still validated.
- Deliveries are immutable after posting.

### Open questions

- **OQ-SALES-004-1:** Is a delivery date required? Default assumption: yes, defaults to today.
- **OQ-SALES-004-2:** Can a delivery be partially posted? Default assumption: no; a delivery posts in full or stays draft.

## 4. User workflow

### Main flow

1. A warehouse user creates a delivery from a confirmed order.
2. They enter delivered quantities per line and the delivery date.
3. The system validates quantities against remaining and available stock.
4. Posting creates `sales_issue` movements, reduces on-hand, consumes reservations, and updates order status.
5. Order detail shows delivered and remaining quantities.

### Alternative and failure flows

- **Quantity exceeds remaining:** rejected.
- **Insufficient available stock:** rejected.
- **Order not confirmed:** rejected.
- **Posted delivery edit/delete:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-004-001 | Movement per line | Posting MUST create a `sales_issue` movement per line atomically with balance updates. |
| BR-SALES-004-001b | Remaining cap | Delivered quantity MUST NOT exceed remaining order quantity. |
| BR-SALES-004-002 | Reservation consumption | Posting MUST consume the matching active reservation quantity. |
| BR-SALES-004-003 | Immutability | Posted deliveries MUST NOT be edited or deleted. |
| BR-SALES-004-004 | Status progression | First delivery moves to PARTIALLY_FULFILLED; full delivery to FULFILLED. |
| BR-SALES-004-005 | Organization scope | Deliveries MUST be scoped to the active organization. |
| BR-SALES-004-006 | Traceability | Movements MUST reference the delivery and sales order. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Post | POSTED | Valid quantities and stock |
| DRAFT | Cancel | CANCELLED | Not posted |
| POSTED | Edit/delete | Rejected | Immutability |

Order status transitions are defined in SALES-002.

## 7. Data and business impact

### Records involved

- Delivery header and lines; stock movements; reservations; sales-order delivered quantities; audit entries.

### Side effects

- On-hand decreases; reserved decreases; order fulfillment advances.

### Transaction expectations

- Delivery posting, stock movements, reservation consumption, and order status update MUST be atomic.

## 8. UI behavior

### Entry point

Sales → Deliveries; Sales Order detail → Create Delivery.

### Main interface

- Delivery list with status/date filters; detail with lines and linked order.
- Form with order lines prefilled with remaining quantities.
- Post action with consequence confirmation.

### UI states and feedback

- Loading, empty, validation error, insufficient-stock error, operation error, and success states.
- No success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/deliveries` | List | Filters; scoped |
| `POST /api/v1/deliveries` | Create draft | Order must be confirmed; lines valid |
| `GET /api/v1/deliveries/:id` | Detail | Lines and linked order |
| `POST /api/v1/deliveries/:id/post` | Post delivery | Atomic stock + reservation + order update |
| `GET /api/v1/sales-orders/:id/deliveries` | Linked deliveries | Scoped |

## 10. Acceptance criteria

### AC-SALES-004-001 — Partial delivery

```gherkin
Scenario: Deliver part of an order
  Given a confirmed order for 10 with 10 reserved
  When a delivery of 4 is posted
  Then on-hand decreases by 4
  And a sales_issue movement references the delivery
  And the order shows delivered 4 and remaining 6
```

### AC-SALES-004-002 — Exceed remaining

```gherkin
Scenario: Deliver more than remaining
  Given remaining quantity of 6
  When a delivery of 7 is attempted
  Then the request is rejected and no movement is created
```

### AC-SALES-004-003 — Full fulfillment

```gherkin
Scenario: Complete an order
  Given remaining quantity of 6
  When a delivery of 6 is posted
  Then the order status is FULFILLED
```

## 11. Dependencies and related features

- SALES-002 orders; SALES-003 reservations; INV-002 stock; S7 invoicing.

## 12. Non-functional considerations

- Decimal-safe quantities; concurrency-safe posting.

## 13. Verification plan (test-first)

1. **Unit first:** remaining/delivered calculations and post preconditions.
2. **Integration:** atomic posting, reservation consumption, remaining cap, immutability, org scoping.
3. **API:** permissions, validation, 400/403 responses.
4. **E2E:** order → confirm → partial delivery → remaining visible → full delivery → fulfilled.

## 14. Implementation notes

- Reuse the INV-002 outbound movement engine; do not duplicate stock arithmetic.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-SALES-004-1 and -2 defaults: delivery date defaults to today and a delivery posts in full. | User accepted stated defaults at the S6 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 6 — `apps/api` delivery posting with sales_issue movements, reservation consumption, and order fulfillment; `apps/web` delivery create/post flow.
- **Tests:** `pnpm test:all` on 2026-11-30 — 155 tests passed (39 API unit, 58 web unit, 30 integration, 22 API, 6 E2E). Manual checks: partial/full delivery reduces on-hand, over-delivery rejected, reservations consumed, and order fulfilled.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the sales workflow. Invoicing, receipts, credit notes, returns, and backorder authorization remain for later slices.