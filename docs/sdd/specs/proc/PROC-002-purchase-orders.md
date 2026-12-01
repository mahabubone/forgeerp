# PROC-002 — Purchase order lifecycle

> **Module:** Procurement  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.3, §10.4, §10.7, §19, §26.2  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §9.1

---

## 1. Summary

### User problem

The business needs a controlled purchase document that records agreed prices and quantities, can be approved, and can be received against in multiple deliveries.

### Desired outcome

A procurement user can create a purchase order directly or from an approved requisition, submit and approve it, mark it sent, receive it partially or fully, and close it. The order preserves ordered, received, rejected, and remaining quantities.

### Scope

**In scope**

- Purchase order header: number, supplier, order date, expected receipt date, deliver-to warehouse, currency, payment terms, notes, status.
- Lines: product/service, quantity, unit, unit price, discount, tax where applicable, line totals.
- Explicit state actions and transaction-safe document numbering.
- Links to requisition, goods receipts, and supplier bills.
- Decimal-safe totals in the organization currency.

**Out of scope**

- Supplier portal, quotation comparison, and advanced vendor scorecards.
- Financial posting and accounts payable (PROC-004 records bills; finance posting is S7).
- Inventory posting from the order itself (only receipts change stock).
- Multi-currency transactions.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Procurement Officer | Create and edit drafts, submit | `procurement.create` |
| Approver | Approve or reject | `procurement.approve` |
| Procurement / Warehouse | Mark sent, view outstanding quantities | `procurement.view` |
| Administrator | Cancel exceptionally | `procurement.manage` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization, active supplier from BP-002, products/units from S2, warehouses from S3.

### Assumptions

- Approval is a single step; the organization may skip it only by granting `procurement.approve` to the same role.
- Document numbers use the organization's PO prefix and a concurrency-safe sequence.

### Open questions

- **OQ-PROC-002-1:** Is a requisition required? Default assumption: no.
- **OQ-PROC-002-2:** Can a sent order be edited? Default assumption: no; only its status and notes may advance.

## 4. User workflow

### Main flow

1. A procurement user creates a purchase order directly or from an approved requisition.
2. They add lines with quantities and prices; totals are calculated and displayed.
3. The order is submitted and approved, then marked sent.
4. Goods receipts are created against it (PROC-003/INV-003), updating received and remaining quantities.
5. Once all quantity is received, the order is marked RECEIVED and later CLOSED.

### Alternative and failure flows

- **Inactive supplier/product/warehouse:** rejected.
- **Unauthorized approve/send/cancel:** rejected by backend.
- **Invalid transition:** rejected; no status change.
- **Duplicate number:** prevented by database constraint and concurrency-safe sequence.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-PROC-002-001 | Snapshot prices | Confirmed line prices MUST NOT be rewritten by later supplier/product price changes. |
| BR-PROC-002-002 | Explicit states | Status MUST change only through defined actions. |
| BR-PROC-002-003 | Received limit | Receipts MUST NOT exceed remaining order quantity without an authorized tolerance (tolerance deferred in P0). |
| BR-PROC-002-004 | Decimal-safe totals | All money values MUST use exact decimal storage in the order currency. |
| BR-PROC-002-005 | Organization scope | Orders MUST be scoped to the active organization. |
| BR-PROC-002-006 | Posted immutability | A sent/received order's lines MUST NOT be edited; corrections use later adjustment workflows. |
| BR-PROC-002-007 | Traceability | Order MUST link to requisition, receipts, and bills where present. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Submit | SUBMITTED | Valid supplier, warehouse, and lines |
| SUBMITTED | Approve | APPROVED | `procurement.approve` |
| SUBMITTED | Reject | REJECTED | Reason recorded |
| APPROVED | Mark sent | SENT | Actor authorized |
| SENT | Receive (first receipt) | PARTIALLY_RECEIVED | Receipt posted |
| SENT/PARTIALLY_RECEIVED | Receive all | RECEIVED | Remaining quantity is zero |
| RECEIVED | Close | CLOSED | No outstanding receipt/bill discrepancy |
| DRAFT/SUBMITTED | Cancel | CANCELLED | No posted receipts |

## 7. Data and business impact

### Records involved

- Purchase order header and lines; links to requisition, receipts, bills; audit entries.

### Side effects

- No stock or accounting effect at order creation; receipts and bills create their own effects.

### Transaction expectations

- Creating an order with lines and its number MUST be atomic.
- Conversion from a requisition MUST mark the requisition converted in the same transaction.

## 8. UI behavior

### Entry point

Procurement → Purchase Orders.

### Main interface

- List with status/supplier/date filters; detail with lines, totals, received/remaining quantities, and related documents.
- Form grouped into header, supplier/warehouse, lines, and totals.
- Action buttons for submit, approve, reject, mark sent, close, and cancel.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirm before cancel/reject; no success claim before API confirmation.
- Status labels use text, not color alone.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/purchase-orders` | List | Filters by status/supplier/date |
| `POST /api/v1/purchase-orders` | Create draft | May include `requisitionId`; atomic lines |
| `GET /api/v1/purchase-orders/:id` | Detail | Includes quantities and linked documents |
| `POST /api/v1/purchase-orders/:id/submit` | Submit | Valid lines |
| `POST /api/v1/purchase-orders/:id/approve` | Approve | `procurement.approve` |
| `POST /api/v1/purchase-orders/:id/reject` | Reject | Reason |
| `POST /api/v1/purchase-orders/:id/mark-sent` | Mark sent | APPROVED only |
| `POST /api/v1/purchase-orders/:id/close` | Close | RECEIVED only |
| `POST /api/v1/purchase-orders/:id/cancel` | Cancel | No posted receipts |

No generic PATCH endpoint may change status or lines of a posted order.

## 10. Acceptance criteria

### AC-PROC-002-001 — Create and approve

```gherkin
Scenario: Procurement user creates and approves an order
  Given an active supplier, product, and warehouse
  When the user creates a draft with one line and submits and approves it
  Then the order is APPROVED with a unique order number
  And its line price is preserved as a snapshot
```

### AC-PROC-002-002 — Invalid transition

```gherkin
Scenario: Mark a draft order as sent
  Given a DRAFT purchase order
  When a user calls mark-sent
  Then the backend rejects the request and status remains DRAFT
```

### AC-PROC-002-003 — Received quantities

```gherkin
Scenario: Received and remaining quantities after a partial receipt
  Given an order line of 10 units and a posted receipt of 4
  When the order detail is viewed
  Then received is 4 and remaining is 6
```

## 11. Dependencies and related features

- PROC-001 requisitions; BP-002 suppliers; S2 products/units; S3 warehouses; PROC-003/INV-003 receipts; PROC-004 bills.

## 12. Non-functional considerations

- Money uses PostgreSQL `numeric`; totals computed with decimal-safe helpers.

## 13. Verification plan (test-first)

1. **Unit first:** state transitions, line total calculation, remaining quantity.
2. **Integration:** unique numbering, atomic lines, conversion idempotency, org scoping, and posted-line immutability.
3. **API:** validation, permissions, explicit action endpoints, and 400/403/409 responses.
4. **E2E:** create → submit → approve → mark sent → partial receipt → received and remaining visible.

## 14. Implementation notes

- Use a dedicated document-number sequence with a unique constraint rather than a read-modify-write counter.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-PROC-002-1 and -2 defaults: requisition is optional and sent/received order lines are immutable. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` purchase order lifecycle, numbering, totals, and receipts linkage; `apps/web` Purchase Orders page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: create/submit/approve/mark-sent, invalid transition 400, unique PO numbers, and remaining quantities.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
