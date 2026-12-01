# SALES-002 — Sales order lifecycle

> **Module:** Sales  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §9.3–9.7, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.2, §8.5

---

## 1. Summary

### User problem

The business needs a controlled customer order that captures agreed prices, checks availability, reserves stock, and tracks fulfillment without re-entering data.

### Desired outcome

A sales user can create an order directly or from a quotation, submit and approve it, confirm it with stock reservation, see delivered and outstanding quantities, and close or cancel it.

### Scope

**In scope**

- Order header: number, customer, order date, requested delivery date, delivery address, currency, notes, status.
- Lines: product, quantity, unit, unit price, discount, tax, line totals.
- Explicit states and actions; snapshot of confirmed lines and prices.
- Availability display distinguishing on-hand, reserved, available, and incoming.
- Links to quotation, reservations, deliveries, invoices, receipts.
- Cancellation releasing remaining reservations.

**Out of scope**

- Stock reservation mechanics (SALES-003).
- Delivery creation and posting (SALES-004).
- Invoicing and receipts (S7).
- Credit notes, returns, and backorder authorization.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales Executive | Create and submit orders | `sales.create`, `sales.view` |
| Sales Manager | Approve orders | `sales.approve` |
| Warehouse | View availability and deliveries | `sales.view`, `inventory.view` |
| Accountant | View orders and billing status | `sales.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active customer (BP-001), active products/units (S2), warehouses (S3), stock balances (INV-002).

### Assumptions

- Approval is a single step and may be skipped only by granting `sales.approve` to the creator's role.
- Confirmation reserves available stock through SALES-003; no backorder is created by default.

### Open questions

- **OQ-SALES-002-1:** Is a requested delivery date required? Default assumption: optional.
- **OQ-SALES-002-2:** Can a confirmed order be edited? Default assumption: no; changes require cancellation and a new order.

## 4. User workflow

### Main flow

1. A sales user creates an order directly or converts an approved quotation.
2. They add lines with quantities and prices; totals are calculated.
3. The order is submitted and approved, then confirmed.
4. Confirmation reserves available stock (SALES-003) or reports shortages.
5. Deliveries are posted (SALES-004), updating delivered and remaining quantities.
6. The order is fulfilled and closed.

### Alternative and failure flows

- **Inactive customer/product:** rejected.
- **Insufficient stock at confirmation:** rejected under default no-backorder policy.
- **Invalid transition:** rejected.
- **Cancel with reservations:** remaining reservations released atomically.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-002-001 | Valid references | Confirmed orders MUST use active customers and products. |
| BR-SALES-002-002 | Snapshot | Confirmed lines and prices MUST NOT be rewritten by master-data changes. |
| BR-SALES-002-003 | Explicit states | Status MUST change only through defined actions. |
| BR-SALES-002-004 | Reservation on confirm | Confirmation MUST reserve available stock or fail without changing status. |
| BR-SALES-002-005 | Delivery cap | Total delivered quantity MUST NOT exceed ordered quantity. |
| BR-SALES-002-006 | Cancel releases | Cancelling MUST release remaining reservations. |
| BR-SALES-002-007 | Organization scope | Orders MUST be scoped to the active organization. |
| BR-SALES-002-008 | Unique number | Order numbers MUST be unique and concurrency-safe. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Submit | SUBMITTED | Valid customer and lines |
| SUBMITTED | Approve | APPROVED | `sales.approve` |
| SUBMITTED | Reject | REJECTED | Reason |
| APPROVED | Confirm | CONFIRMED | Stock reserved successfully |
| CONFIRMED | Deliver (partial) | PARTIALLY_FULFILLED | Delivery posted |
| CONFIRMED/PARTIALLY_FULFILLED | Deliver (full) | FULFILLED | Remaining quantity zero |
| FULFILLED | Close | CLOSED | No open issues |
| DRAFT/SUBMITTED/APPROVED | Cancel | CANCELLED | Reservations released |

## 7. Data and business impact

### Records involved

- Sales order header and lines; reservations (SALES-003); deliveries (SALES-004); audit entries.

### Side effects

- Stock reservation changes availability; delivery changes on-hand.

### Transaction expectations

- Confirmation, reservation, and status update MUST be atomic.
- Cancellation and reservation release MUST be atomic.

## 8. UI behavior

### Entry point

Sales → Sales Orders.

### Main interface

- List with status/customer/date filters; detail with lines, totals, reserved/delivered/invoiced/outstanding, and linked documents.
- Form with customer, dates, address, and line editor.
- Actions submit, approve, reject, confirm, close, cancel.

### UI states and feedback

- Loading, empty, validation error, insufficient-stock error, operation error, and success states.
- Confirm before cancel; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/sales-orders` | List | Filters; scoped |
| `POST /api/v1/sales-orders` | Create draft | Direct or `quotationId` |
| `GET /api/v1/sales-orders/:id` | Detail | Lines, quantities, links |
| `POST /api/v1/sales-orders/:id/submit` | Submit | Valid lines |
| `POST /api/v1/sales-orders/:id/approve` | Approve | `sales.approve` |
| `POST /api/v1/sales-orders/:id/reject` | Reject | Reason |
| `POST /api/v1/sales-orders/:id/confirm` | Confirm + reserve | Atomic reservation |
| `POST /api/v1/sales-orders/:id/close` | Close | FULFILLED |
| `POST /api/v1/sales-orders/:id/cancel` | Cancel + release | No posted deliveries |

## 10. Acceptance criteria

### AC-SALES-002-001 — Direct order and confirm

```gherkin
Scenario: Create and confirm a direct order
  Given an active customer and product with available stock
  When a sales user creates, submits, approves and confirms the order
  Then the order is CONFIRMED
  And available stock is reduced by the reserved quantity
```

### AC-SALES-002-002 — Insufficient stock

```gherkin
Scenario: Confirm without enough stock
  Given available stock of 2 and an order for 5
  When confirm is attempted
  Then the request is rejected
  And the order remains APPROVED
```

### AC-SALES-002-003 — Cancel releases reservations

```gherkin
Scenario: Cancel a confirmed order
  Given a confirmed order with active reservations
  When the order is cancelled
  Then reservations are released
  And available stock is restored
```

## 11. Dependencies and related features

- SALES-001 quotations; BP-001 customers; INV-002 stock; SALES-003 reservations; SALES-004 deliveries; S7 invoicing.

## 12. Non-functional considerations

- Decimal-safe money; concurrency-safe numbering and reservation.

## 13. Verification plan (test-first)

1. **Unit first:** state transitions, totals, delivered/remaining.
2. **Integration:** confirmation reservation atomicity, cancel release, org scoping, unique numbering, snapshot preservation.
3. **API:** validation, permissions, 400/403/409 responses.
4. **E2E:** order → confirm → partial delivery → fulfilled → close.

## 14. Implementation notes

- Store confirmed line snapshots; do not resolve product prices at read time.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-SALES-002-1 and -2 defaults: requested delivery date is optional and confirmed orders are not edited. | User accepted stated defaults at the S6 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 6 — `apps/api` sales-order lifecycle, confirmation reservation, cancellation release, and fulfillment status; `apps/web` Sales Orders page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 155 tests passed (39 API unit, 58 web unit, 30 integration, 22 API, 6 E2E). Manual checks: direct order, confirm reserves, cancel releases, insufficient stock blocks, and delivered/remaining visibility.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the sales workflow. Invoicing, receipts, credit notes, returns, and backorder authorization remain for later slices.