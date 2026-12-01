# PROC-004 — Supplier bill and matching

> **Module:** Procurement  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.6, §10.7, §13.5, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §9.1

---

## 1. Summary

### User problem

Supplier bills must be checked against what was ordered and received; otherwise mismatches are paid silently and payables become unreliable.

### Desired outcome

A procurement or accounting user can record a supplier bill linked to a purchase order and receipts, see quantity and price variances, acknowledge variances explicitly, and post the bill without silently rewriting it.

### Scope

**In scope**

- Supplier bill header: number, supplier, bill date, reference, optional purchase order, currency, status.
- Bill lines: product, quantity, unit price, tax, optional receipt-line reference.
- Matching view: ordered, received (accepted), and billed quantities; ordered and billed unit prices; variance flags.
- Posting with explicit variance acknowledgement; posted bills immutable.
- Outstanding payable display derived from posted bills (informational; no journal entries yet).

**Out of scope**

- Journal posting and double-entry accounting (S7).
- Supplier payment recording and allocation (FIN-004 in S7).
- Credit notes, reversals, and tax validation.
- Automatic bill creation from supplier documents.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Procurement Officer | Create and submit bills | `procurement.create` |
| Accountant / Approver | Post bills | `finance.post` |
| Accountant / Management Viewer | View bills and matching | `procurement.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted supplier exists (BP-002), purchase order and receipts exist (PROC-002/003/INV-003).

### Assumptions

- A bill may be created without a purchase order only as an explicit non-PO bill; this slice focuses on PO-linked bills.
- Matching compares accepted received quantity to billed quantity, and PO unit price to billed unit price.

### Open questions

- **OQ-PROC-004-1:** Can a bill be posted with variances? Default assumption: yes, only when `acknowledgeVariance` is supplied.
- **OQ-PROC-004-2:** Is a bill required to match a single purchase order? Default assumption: one PO per bill in P0; multiple POs per bill deferred.

## 4. User workflow

### Main flow

1. A user creates a draft bill and selects a supplier and purchase order.
2. They add bill lines with quantities and prices, optionally referencing receipt lines.
3. The system computes variances against the order and receipts and displays them.
4. If variances exist, the user must acknowledge them explicitly before posting.
5. Posting makes the bill immutable and updates the outstanding payable view.

### Alternative and failure flows

- **Inactive supplier or PO not in valid state:** rejected.
- **Unauthorized posting:** rejected by backend.
- **Variance not acknowledged:** posting rejected.
- **Posted bill edit/delete:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-PROC-004-001 | Visible variances | Quantity and price differences MUST be shown, never silently accepted. |
| BR-PROC-004-002 | Explicit acknowledgement | Posting with a variance MUST require `acknowledgeVariance: true`. |
| BR-PROC-004-003 | Immutability | A posted bill MUST NOT be edited or deleted. |
| BR-PROC-004-004 | Decimal-safe money | Monetary values MUST use exact decimals in the organization currency. |
| BR-PROC-004-005 | Traceability | Bill lines MUST retain their PO and receipt references where present. |
| BR-PROC-004-006 | Organization scope | Bills MUST be scoped to the active organization. |
| BR-PROC-004-007 | Derived payable | Outstanding payable MUST be derived from posted bills, not an editable total. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Post | POSTED | Valid lines; variances acknowledged if present |
| DRAFT | Cancel | CANCELLED | Not posted |
| POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Supplier bill header and lines; links to purchase order and receipts; audit records.

### Side effects

- Outstanding payable view increases. No stock movement and no journal entry in this slice.

### Transaction expectations

- Bill posting and variance validation MUST be atomic; no partially posted bill.

## 8. UI behavior

### Entry point

Procurement → Supplier Bills; Purchase Order detail → Create Bill.

### Main interface

- Bill list with status/supplier/date filters; detail with lines and matching table.
- Matching table shows ordered, received, billed, and variance columns with text labels.
- Post action with acknowledgement checkbox when variances exist.

### UI states and feedback

- Loading, empty, validation error, variance warning, operation error, and success states.
- Confirm before posting; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/supplier-bills` | List bills | Scoped; filters |
| `POST /api/v1/supplier-bills` | Create draft | Valid supplier/PO/lines |
| `GET /api/v1/supplier-bills/:id` | Detail | Includes lines and matching result |
| `GET /api/v1/supplier-bills/:id/matching` | Matching result | Quantity/price variances per line |
| `POST /api/v1/supplier-bills/:id/post` | Post bill | `finance.post`; variance acknowledgement |

No DELETE endpoint for posted bills.

## 10. Acceptance criteria

### AC-PROC-004-001 — Matching shows variances

```gherkin
Scenario: Bill quantity exceeds received quantity
  Given an order line of 10 and accepted received quantity 8
  When a bill of 10 units is recorded
  Then matching shows a billed-received variance of 2
  And the variance is not silently accepted
```

### AC-PROC-004-002 — Acknowledgement required

```gherkin
Scenario: Post a bill with a variance
  Given a bill with a quantity variance and no acknowledgement
  When an authorized user posts it
  Then the backend rejects the request
  And the bill remains DRAFT
```

### AC-PROC-004-003 — Immutability

```gherkin
Scenario: Edit a posted bill
  Given a POSTED supplier bill
  When an update request is sent
  Then the backend rejects it
  And the bill is unchanged
```

### AC-PROC-004-004 — Derived payable

```gherkin
Scenario: Outstanding payable view
  Given a posted bill of 1000
  When the supplier payable view is opened
  Then it shows 1000 derived from the posted bill
  And no journal entry is created in this slice
```

## 11. Dependencies and related features

- BP-002 suppliers; PROC-002 purchase orders; PROC-003/INV-003 receipts; S7 finance posting and payments.

## 12. Non-functional considerations

- Money uses PostgreSQL `numeric`; variances computed with decimal-safe helpers.

## 13. Verification plan (test-first)

1. **Unit first:** variance calculation, acknowledgement rule, and payable derivation.
2. **Integration:** organization scoping, atomic posting, immutability, and variance validation with a locked bill row.
3. **API:** validation, `finance.post` permission, 400/403 responses, and matching response shape.
4. **E2E:** create order → receive partially → create bill → view variance → acknowledge and post → payable view derived.

## 14. Implementation notes

- Do not create journal entries here; the S7 finance slice links source documents to journals.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-PROC-004-1 and -2 defaults: bills may post with variances only with explicit acknowledgement; one PO per bill in P0. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` supplier bills, matching, variance acknowledgement, and payable view; `apps/web` Supplier Bills page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: variance detection, acknowledgement-required posting, immutable posted bill, and payable derived from posted bills.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
