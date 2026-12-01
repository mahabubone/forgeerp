# INV-005 — Stock reservation and release

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §11.3, §11.5, §11.7, §18, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.4, §8.5

---

## 1. Summary

### User problem

Demand must be able to claim stock without physically removing it. Without reservations, the same units can be promised twice.

### Desired outcome

A user can reserve available stock against a source, see it as reserved rather than on-hand, and release it so availability is restored.

### Scope

**In scope**

- Reservation record: product, warehouse, quantity, status, source document type/reference, actor, timestamps, release reason.
- Reserve action: increases reserved quantity; on-hand is unchanged; available decreases.
- Release action: decreases reserved quantity; available is restored; idempotent.
- Reservation list with filters by product, warehouse, status, and source reference.
- Concurrency-safe reservation and duplicate-submit protection.

**Out of scope**

- Sales-order-driven reservation (later sales sprint; this slice supports a manual source reference).
- Fulfillment/consumption of a reservation (later delivery and issue workflows).
- Reservation expiry and automatic release.
- Backorder policy beyond reporting insufficient availability.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer | Create and release reservations | `inventory.view`, `inventory.issue` |
| Sales, Procurement, Production | View reservations | `inventory.view` |
| Administrator | Exceptional release | `inventory.manage` |

## 3. Preconditions and assumptions

### Preconditions

- Stock balances with on-hand quantity exist (INV-002).
- Active organization from S1.

### Assumptions

- Negative stock is disabled: a reservation cannot exceed available quantity.
- A reservation does not create a stock movement; only later fulfillment does.

### Open questions

- **OQ-INV-005-1:** Should duplicate reservation submissions be deduplicated by a client-supplied idempotency key? Default assumption: yes, an optional unique `requestId` per organization; repeated use returns the existing reservation.
- **OQ-INV-005-2:** Can multiple reservations exist for the same source? Default assumption: yes; each is a separate record.

## 4. User workflow

### Main flow

1. A user opens Inventory → Reservations and chooses to reserve stock.
2. They select product, warehouse, quantity, and an optional source reference.
3. The system checks available quantity, then creates the reservation and increases the balance's reserved quantity atomically.
4. Stock overview shows on-hand unchanged, reserved increased, and available decreased.
5. The user releases the reservation with a reason; reserved decreases and availability is restored.

### Alternative and failure flows

- **Insufficient available quantity:** rejected; no reservation and no balance change.
- **Concurrent reservations:** serialized so combined reservations cannot exceed available.
- **Duplicate request id:** returns the original reservation; does not reserve twice.
- **Release of an already released reservation:** succeeds without changing the balance again.
- **Warehouse or product inactive:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-INV-005-001 | No physical change | A reservation MUST change reserved quantity only, never on-hand. |
| BR-INV-005-002 | Availability limit | Reserved quantity MUST NOT exceed available quantity under the default policy. |
| BR-INV-005-003 | Release restores | Releasing a reservation MUST restore available quantity exactly once. |
| BR-INV-005-004 | Atomic balance change | Reservation creation/release and the balance update MUST succeed or fail together. |
| BR-INV-005-005 | Concurrency safety | Concurrent reservations MUST be serialized or conditionally updated; no oversell. |
| BR-INV-005-006 | Duplicate protection | A repeated idempotency key MUST NOT create a second reservation. |
| BR-INV-005-007 | Explicit source | A reservation MUST record its source document type/reference or an explicit manual reference. |
| BR-INV-005-008 | Organization scope | Reservations MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Reserve | Active | Available quantity is sufficient |
| Active | Release | Released | Reason recorded; balance reserved decreases once |
| Active | Fulfill | Fulfilled | Later delivery/issue workflow; not available in this slice |

Releasing a `Released` or `Fulfilled` reservation MUST be a no-op, not a second balance change.

## 7. Data and business impact

### Records involved

- Reservation (organization, product, warehouse, quantity, status, source type/reference, request id, actor, release reason, timestamps).
- Stock balance reserved quantity (updated, not replaced).

### Side effects

- Available quantity changes; on-hand and movement history do not change.

### Transaction expectations

- The availability check, balance update, and reservation creation/release MUST be one database transaction with a row lock or conditional update on the balance.

## 8. UI behavior

### Entry point

Inventory → Reservations; also linked from Stock Overview.

### Main interface

- Reservation list with filters (product, warehouse, status, source reference).
- Reserve form with product, warehouse, quantity, source reference, and optional request id.
- Release confirmation requiring a reason.

### UI states and feedback

- Loading, empty, no-results, validation error, insufficient-stock error, operation error, and success states.
- Show available quantity next to the input; never imply that on-hand decreased.
- Do not show success before the API confirms.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/reservations` | List reservations | Filters; scoped |
| `POST /api/v1/reservations` | Reserve available stock | Quantity positive; availability check; idempotency key; `inventory.issue` |
| `POST /api/v1/reservations/:id/release` | Release a reservation | Reason required; idempotent; `inventory.issue` |
| `GET /api/v1/stock` | Reflect reserved/available | Consumes INV-002 overview |

## 10. Acceptance criteria

### AC-INV-005-001 — Reserve without changing on-hand

```gherkin
Scenario: Reserve part of available stock
  Given a balance with on-hand 10, reserved 0
  When a user reserves 3 units
  Then reserved is 3, available is 7, and on-hand is 10
  And no stock movement is created
```

### AC-INV-005-002 — Insufficient availability

```gherkin
Scenario: Reserve more than available
  Given a balance with on-hand 10 and reserved 3
  When a user reserves 8 units
  Then the request is rejected
  And reserved remains 3 and no reservation is created
```

### AC-INV-005-003 — Release restores availability

```gherkin
Scenario: Release a reservation
  Given an active reservation of 3 units
  When a user releases it with a reason
  Then reserved returns to its prior value
  And a second release request does not change the balance again
```

### AC-INV-005-004 — Concurrent reservations

```gherkin
Scenario: Two reservations compete for the same stock
  Given a balance with available 5 units
  When two users each attempt to reserve 4 units concurrently
  Then exactly one reservation succeeds
  And available never becomes negative
```

### AC-INV-005-005 — Duplicate submission

```gherkin
Scenario: Retry a reservation with the same request id
  Given a reservation created with request id "req-123"
  When the same request is submitted again with "req-123"
  Then the original reservation is returned
  And reserved quantity is unchanged
```

## 11. Dependencies and related features

- INV-002 balances and movement ledger; INV-001 warehouses; S2 products.
- Later sales, procurement, and manufacturing sprints create and consume reservations.

## 12. Non-functional considerations

- Quantities MUST use PostgreSQL `numeric` and decimal-safe arithmetic.
- Concurrency behavior MUST be proven by an integration test, not assumed.

## 13. Verification plan (test-first)

1. **Unit first:** availability calculation, status transitions, idempotency rules, release no-op behavior.
2. **Integration:** atomic reservation/release, unique request id, insufficient-stock rejection, and two concurrent reservations against one balance.
3. **API:** validation, `inventory.issue` permission, 400/403/409 responses, and list filters.
4. **E2E:** opening balance → reserve → overview shows reserved/available → release → overview restored.
5. Frontend tests for reserve/release forms and insufficient-stock messaging.

## 14. Implementation notes

- Use `SELECT ... FOR UPDATE` or a conditional `UPDATE ... WHERE on_hand - reserved >= quantity` inside the transaction.
- Do not add a generic locking framework.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-INV-005-1 and -2 defaults as non-blocking: optional organization-scoped request id deduplicates submissions; multiple reservations may share a source reference. | User accepted stated defaults at the S3 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 3 — `apps/api` reservations with locked balance updates, idempotency, and release; `apps/web` Reservations page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 95 tests passed (25 API unit, 44 web unit, 13 integration, 10 API, 3 E2E). Manual checks: reserve leaves on-hand unchanged, insufficient availability 400, duplicate request id returns the same reservation, two concurrent reservations yield one success, release restores reserved once, and second release is a no-op.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the inventory workflow. No transfers, adjustments, or stock counts yet.
