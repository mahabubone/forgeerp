# SALES-001 — Quotation management

> **Module:** Sales  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §9.2, §9.3, §9.7, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.2

---

## 1. Summary

### User problem

Sales often needs to send a customer an offer before an order is confirmed, and that offer must convert cleanly into an order without re-entering lines.

### Desired outcome

A sales user can create a basic quotation, submit and approve it, and convert it into a sales order while preserving the quoted lines and prices.

### Scope

**In scope**

- Quotation header: number, customer, quotation date, valid-until date, currency, notes, status.
- Lines: product, quantity, unit, unit price, discount, tax where applicable.
- States: DRAFT → SUBMITTED → APPROVED → CONVERTED, plus REJECTED/CANCELLED.
- Conversion to a sales order draft (SALES-002).

**Out of scope**

- Multi-step approvals and approval limits.
- Quote versioning and revision comparison.
- Inventory reservation or financial posting.
- PDF/email delivery of quotations.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales Executive | Create and submit quotations | `sales.create`, `sales.view` |
| Sales Manager / Approver | Approve or reject | `sales.approve` |
| Accountant / Management Viewer | View quotations | `sales.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization, active customer (BP-001), active products/units (S2).

### Assumptions

- A quotation is optional; sales orders can be created directly.
- One approval decision is sufficient for P0.
- Quoted prices are snapshots and do not change when product master prices change.

### Open questions

- **OQ-SALES-001-1:** Is a valid-until date required? Default assumption: optional.
- **OQ-SALES-001-2:** Can an approved quotation be edited? Default assumption: no; create a new quotation.

## 4. User workflow

### Main flow

1. A sales user creates a draft quotation for a customer with lines.
2. The user submits it for approval.
3. An approver approves or rejects it.
4. An approved quotation is converted into a sales order draft.
5. The quotation shows its status and the resulting order reference.

### Alternative and failure flows

- **Empty lines:** submission rejected.
- **Inactive customer/product:** rejected.
- **Unauthorized approval:** rejected by backend.
- **Double conversion:** idempotent; no duplicate order.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-001-001 | Explicit states | Status changes MUST use defined actions. |
| BR-SALES-001-002 | No side effects | Quotations MUST NOT change stock or finance. |
| BR-SALES-001-003 | Snapshot | Converted order lines MUST retain quoted prices and descriptions. |
| BR-SALES-001-004 | One conversion | An approved quotation MUST convert to at most one order. |
| BR-SALES-001-005 | Organization scope | Quotations MUST be scoped to the active organization. |
| BR-SALES-001-006 | Unique number | Quotation numbers MUST be unique and concurrency-safe. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Submit | SUBMITTED | Valid customer and lines |
| SUBMITTED | Approve | APPROVED | Actor has `sales.approve` |
| SUBMITTED | Reject | REJECTED | Reason recorded |
| APPROVED | Convert | CONVERTED | Valid order draft created atomically |
| DRAFT/SUBMITTED | Cancel | CANCELLED | Not converted |

## 7. Data and business impact

### Records involved

- Quotation header and lines; conversion reference to sales order; audit entries.

### Side effects

- None on stock or finance.

### Transaction expectations

- Conversion and quotation status update MUST be atomic.

## 8. UI behavior

### Entry point

Sales → Quotations.

### Main interface

- List with status/customer filters; detail with lines, totals, and linked order.
- Form with customer, dates, and line editor.
- Actions submit, approve, reject, convert, cancel.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirm before reject/cancel; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/quotations` | List | Filters; scoped |
| `POST /api/v1/quotations` | Create draft | Customer and line validation |
| `GET /api/v1/quotations/:id` | Detail | Lines and status |
| `POST /api/v1/quotations/:id/submit` | Submit | Valid lines |
| `POST /api/v1/quotations/:id/approve` | Approve | `sales.approve` |
| `POST /api/v1/quotations/:id/reject` | Reject | Reason |
| `POST /api/v1/quotations/:id/convert` | Convert to order | Atomic; idempotent |

## 10. Acceptance criteria

### AC-SALES-001-001 — Create and convert

```gherkin
Scenario: Sales user converts a quotation
  Given an approved quotation with one line
  When the user converts it
  Then a sales order draft is created with the same lines and prices
  And the quotation status is CONVERTED
```

### AC-SALES-001-002 — Approval permission

```gherkin
Scenario: Unauthorized approval
  Given a submitted quotation and a user without sales.approve
  When they call approve
  Then the backend rejects the request
  And the quotation stays SUBMITTED
```

### AC-SALES-001-003 — Single conversion

```gherkin
Scenario: Convert twice
  Given an approved quotation already converted
  When convert is called again
  Then the original order is returned and no second order is created
```

## 11. Dependencies and related features

- BP-001 customers; S2 products/units; SALES-002 orders.

## 12. Non-functional considerations

- Money uses exact decimals; numbers are concurrency-safe.

## 13. Verification plan (test-first)

1. **Unit first:** state transitions and conversion idempotency.
2. **Integration:** org scoping, line validation, atomic conversion, one-conversion constraint.
3. **API:** validation, permissions, 400/403/409 responses.
4. **E2E:** quotation → submit → approve → convert → order draft.

## 14. Implementation notes

- Keep quotation lines immutable after approval; conversion copies them into the order.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-SALES-001-1 and -2 defaults: valid-until is optional and approved quotations are not edited. | User accepted stated defaults at the S6 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 6 — `apps/api` quotation lifecycle and conversion; migration 0005; `apps/web` Quotations page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 155 tests passed (39 API unit, 58 web unit, 30 integration, 22 API, 6 E2E). Manual checks: create/submit/approve/convert, unique numbers, single conversion, and snapshot prices.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the sales workflow. Invoicing, receipts, credit notes, returns, and backorder authorization remain for later slices.