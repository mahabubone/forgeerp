# SALES-006 — Customer returns and credit notes

> **Module:** Sales / Finance  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §9, §11.2, §13.2, §26.3  
> **Related blueprint sections:** `docs/product-blueprint.md` §4.4, §6.5

---

## 1. Summary

### User problem

A delivered sales order cannot be corrected when a customer returns goods. The product currently supports reversals but not a return document that returns stock and issues a credit note.

### Desired outcome

An authorized user can record a customer return against a delivery/invoice, return accepted goods to stock, and post a credit note that reduces receivables through double-entry journals.

### Scope

**In scope**

- Customer return header (number, customer, warehouse, date, reason, source delivery/invoice) and lines.
- Posting returns accepted quantity to stock (`customer_return` movement) and creating a credit note.
- Credit note posted as a balanced journal reducing AR and revenue/tax.
- Organization scoping, permissions, audit, and immutable posted records.

**Out of scope**

- Partial-lot/batch returns, restocking fees, and disposition workflows.
- Multi-currency credit notes.
- Refund payouts (a receipt reversal is a separate concern).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales / Accountant | Create and post returns and credit notes | `sales.create`, `finance.post` |
| Viewer | View returns and credit notes | `sales.view`, `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- A posted delivery and/or sales invoice exists (SALES-004, SALES-005).
- Finance accounts and an open period exist (FIN-001, FIN-002).

### Assumptions

- Returns reference an original delivery/invoice; the returned quantity cannot exceed the delivered/invoiced quantity.
- A single credit note per return posting.

### Open questions

- **OQ-1:** Should a return require an invoice, or is a delivery-only return allowed? Default assumption: delivery required; invoice optional.
- **OQ-2:** Should credit notes be a distinct document type or a negative invoice? Default assumption: a distinct credit-note document with its own number.

## 4. User workflow

### Main flow

1. An authorized user opens a delivery/invoice and chooses "Create return".
2. The user enters returned quantities and a reason.
3. The system validates quantities against delivered/invoiced amounts.
4. Posting returns accepted stock and creates a balanced credit note reducing AR.

### Alternative and failure flows

- **Return exceeds delivered quantity:** rejected.
- **Closed accounting period:** rejected.
- **Duplicate submission:** idempotent by request key.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-006-001 | Traceable stock | Posting a return MUST create a `customer_return` stock movement. |
| BR-SALES-006-002 | Quantity cap | Returned quantity MUST NOT exceed the delivered/invoiced quantity. |
| BR-SALES-006-003 | Balanced credit | The credit note MUST post as a balanced journal reducing AR. |
| BR-SALES-006-004 | Immutability | Posted returns and credit notes MUST NOT be edited; corrections use reversal. |
| BR-SALES-006-005 | Org scope | All records MUST be organization scoped. |
| BR-SALES-006-006 | Source reference | The credit note MUST reference the originating return, delivery, and invoice. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create return | Draft | Valid source document |
| Draft | Post | Posted | Quantities valid, period open |
| Posted | (correction) | Reversed | Reversal workflow only |

## 7. Data and business impact

### Records involved

- Customer return header/lines, credit note header/lines, stock movement, journal + lines, audit entries.

### Side effects

- Stock increases at the return warehouse; AR decreases by the credit amount.

### Transaction expectations

- Return posting, stock movement, credit note, and journal MUST succeed or fail together.

## 8. UI behavior

### Entry point

Delivery/invoice detail → "Create return"; Sales → Returns list.

### Main interface

- Return form with lines and reason; credit note preview; posted badge.

### UI states and feedback

- Loading, empty, validation error, closed-period error, success.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/customer-returns` | List returns | Organization scoped |
| `POST /api/v1/customer-returns` | Create a return | Validates source and quantities |
| `GET /api/v1/customer-returns/{id}` | Return detail with credit note | Includes lines and credit note |
| `POST /api/v1/customer-returns/{id}/post` | Post return + credit note | Balanced journal, stock movement |

## 10. Acceptance criteria

### AC-SALES-006-001 — Return to stock

```gherkin
Scenario: Customer return restores stock
  Given a posted delivery of 5 units
  When a return of 2 units is posted
  Then stock increases by 2
  And a customer_return movement exists
```

### AC-SALES-006-002 — Credit note reduces AR

```gherkin
Scenario: Credit note reduces receivables
  Given a posted invoice
  When a return is posted
  Then a balanced credit note reduces AR by the credit amount
```

### AC-SALES-006-003 — Over-return rejected

```gherkin
Scenario: Return beyond delivered quantity rejected
  Given a delivered quantity of 5
  When a return of 6 is posted
  Then the request is rejected
```

## 11. Dependencies and related features

- SALES-004 (deliveries), SALES-005 (invoices/receipts), FIN-002 (journal posting), INV-002 (movements).

## 12. Non-functional considerations

- Money uses exact decimals; no floating point.
- Posted records are immutable; corrections use reversal.

## 13. Verification plan

- [ ] Unit tests for return quantity caps and credit-note line construction.
- [ ] Integration tests for atomic return + stock + credit note + journal, org scoping, immutability.
- [ ] API tests for permissions, over-return, closed period.
- [ ] E2E: delivery → return → stock restored → AR reduced.

## 14. Implementation notes

- Reuse `customer_return` movement type already allowed by the schema check constraint.
- Credit note numbering uses the document-numbering configuration (prefix `CN`).

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User accepted defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** P2 — `apps/api` (sales-returns service/controller, migration `0010_round_gateway.sql`, credit note + journal) and `apps/web` (Sales → Customer Returns).
- **Tests:** 2 unit (returns-math), integration + API + E2E returns suites. Full suite 244 tests pass.
- **Verified date:** 2026-12-01