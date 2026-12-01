# SALES-003 — Stock reservation for sales orders

> **Module:** Sales  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §9.5, §11.3, §11.5, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.2, §6.4

---

## 1. Summary

### User problem

Confirmed demand must claim stock without physically moving it, and cancelling demand must return that stock to availability.

### Desired outcome

Confirming a sales order creates reservations for its lines against available stock; cancelling releases them. Reservations never change on-hand.

### Scope

**In scope**

- Per-line reservation on sales-order confirmation.
- Source type/reference set to the sales order.
- Availability validation against on-hand minus reserved.
- Release of remaining reservations on cancellation.
- Idempotent reservation creation per order line.

**Out of scope**

- Reservation mechanics independent of sales orders (INV-005 covers manual reservations).
- Backorder creation and authorization.
- Reservation expiry.
- Delivery consumption of reservations (SALES-004).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales Executive / Manager | Confirm orders (trigger reservation) | `sales.approve` or `sales.create` as configured |
| Warehouse | View reservations | `inventory.view` |
| System | Release on cancellation | Server-side |

## 3. Preconditions and assumptions

### Preconditions

- Confirmed-eligible sales order (SALES-002), stock balances (INV-002), reservations engine (INV-005).

### Assumptions

- Reservation quantity equals the ordered quantity per line at confirmation.
- No backorder: insufficient availability blocks confirmation.
- Reservations are created with `sourceType='sales_order'` and `sourceReference=<order number>`.

### Open questions

- **OQ-SALES-003-1:** Should partial reservation be allowed when stock is partially available? Default assumption: no; confirmation is all-or-nothing per order.
- **OQ-SALES-003-2:** Should reservations be released automatically on delivery? Default assumption: delivery fulfillment consumes/releases in SALES-004; cancellation releases here.

## 4. User workflow

### Main flow

1. An authorized user confirms a sales order.
2. For each line, the system checks available stock in the order's warehouse.
3. If all lines have sufficient availability, reservations are created and the order becomes CONFIRMED.
4. Stock overview shows reserved increased and available decreased; on-hand unchanged.
5. Cancelling the order releases all active reservations.

### Alternative and failure flows

- **Any line short:** confirmation rejected; no reservations created.
- **Concurrent confirmation/delivery:** serialized by the reservation engine.
- **Duplicate confirmation:** idempotent; no duplicate reservations.
- **Cancel with no active reservations:** succeeds as a no-op.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-003-001 | On-hand unchanged | Reservation MUST NOT change on-hand quantity. |
| BR-SALES-003-002 | Availability limit | Reserved quantity MUST NOT exceed available quantity. |
| BR-SALES-003-003 | All-or-nothing | Confirmation MUST reserve all lines or none. |
| BR-SALES-003-004 | Release on cancel | Cancellation MUST release remaining active reservations. |
| BR-SALES-003-005 | Idempotency | Repeating confirmation MUST NOT duplicate reservations. |
| BR-SALES-003-006 | Traceability | Reservations MUST reference the sales order and line. |
| BR-SALES-003-007 | Organization scope | Reservations MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current state | Action | Next state | Preconditions |
| ------------- | ------ | ---------- | ------------- |
| Order APPROVED | Confirm | Reservations Active | All lines available |
| Reservations Active | Cancel order | Released | Order cancelled |
| Reservations Active | Deliver | Consumed/Released | SALES-004 delivery |

## 7. Data and business impact

### Records involved

- Reservations (INV-005) with sales-order source; stock balance reserved quantity.

### Side effects

- Available quantity decreases; on-hand and movement history unchanged.

### Transaction expectations

- Reservation creation and order status update MUST be atomic; release on cancel MUST be atomic.

## 8. UI behavior

### Entry point

Sales order detail → Confirm; Stock Overview → Reservations.

### Main interface

- Confirmation action showing availability per line and blocking on shortage.
- Reservation list filtered by source order.
- Cancel action with consequence confirmation.

### UI states and feedback

- Loading, insufficient-stock error, validation error, operation error, and success states.
- No success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/reservations?sourceReference=` | List order reservations | Scoped |
| `POST /api/v1/sales-orders/:id/confirm` | Confirm and reserve | Atomic all-or-nothing |
| `POST /api/v1/sales-orders/:id/cancel` | Cancel and release | Atomic release |

## 10. Acceptance criteria

### AC-SALES-003-001 — Confirm reserves

```gherkin
Scenario: Confirm an order with sufficient stock
  Given on-hand 10 and reserved 0
  When an order for 4 is confirmed
  Then reserved is 4 and available is 6
  And on-hand remains 10
```

### AC-SALES-003-002 — Shortage blocks

```gherkin
Scenario: Confirm with insufficient stock
  Given available 2 and an order for 5
  When confirm is attempted
  Then the request is rejected
  And no reservation is created
```

### AC-SALES-003-003 — Cancel releases

```gherkin
Scenario: Cancel releases reservations
  Given an order with active reservations of 4
  When the order is cancelled
  Then reserved returns to its prior value
```

## 11. Dependencies and related features

- SALES-002 orders; INV-005 reservation engine; INV-002 stock; SALES-004 deliveries.

## 12. Non-functional considerations

- Concurrency safety proven by integration test; decimal-safe quantities.

## 13. Verification plan (test-first)

1. **Unit first:** availability and all-or-nothing rules.
2. **Integration:** atomic confirm, shortage rejection, cancel release, idempotency, concurrency.
3. **API:** permissions, 400/403 responses.
4. **E2E:** order → confirm reserves → cancel releases.

## 14. Implementation notes

- Reuse INV-005 reservation logic; do not duplicate balance arithmetic.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-SALES-003-1 and -2 defaults: no partial reservation and no backorder; delivery consumes reservations. | User accepted stated defaults at the S6 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 6 — `apps/api` all-or-nothing reservation on confirmation and release on cancellation using the INV-005 engine; `apps/web` order confirm/cancel flow.
- **Tests:** `pnpm test:all` on 2026-11-30 — 155 tests passed (39 API unit, 58 web unit, 30 integration, 22 API, 6 E2E). Manual checks: on-hand unchanged, reserved/available updated, shortage blocks confirmation, and cancel restores availability.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the sales workflow. Invoicing, receipts, credit notes, returns, and backorder authorization remain for later slices.