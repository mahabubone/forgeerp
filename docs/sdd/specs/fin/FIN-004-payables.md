# FIN-004 — Accounts payable and supplier payments

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.6, §13.2, §13.5, §13.7, §13.8  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §6.6

---

## 1. Summary

### User problem

Posted supplier bills create obligations that must be paid, tracked, and aged, with payments linked to bills and accounting entries.

### Desired outcome

An accountant can record a supplier payment, allocate it to outstanding posted bills, post the journal (debit AP, credit cash/bank), and review AP balances and aging.

### Scope

**In scope**

- Supplier payment header: number, supplier, payment date, amount, cash/bank account, status.
- Allocations to posted supplier bills; unallocated amount remains visible.
- Posting creates a balanced journal through FIN-002.
- AP balance by supplier and basic aging derived from posted journal lines.
- Links to bills and journals.

**Out of scope**

- Recording supplier bills (PROC-004 owns bills).
- Early-payment discounts, multi-currency payments, and bank feeds.
- Editable payable totals and manual adjustments.
- Payment runs and approvals.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant | Create, allocate and post payments | `finance.post`, `finance.view` |
| Procurement user | View supplier balances | `procurement.view`, `finance.view` |
| Management Viewer | Read-only AP views | `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted supplier bills (PROC-004), AP control and cash/bank accounts (FIN-001), open period.

### Assumptions

- Allocation is FIFO by bill due date unless explicitly specified.
- A payment cannot be allocated beyond the outstanding amount of a bill.
- Unallocated payments are retained as identifiable records.

### Open questions

- **OQ-FIN-004-1:** Are partial allocations allowed? Default assumption: yes.
- **OQ-FIN-004-2:** Is cash account required per payment? Default assumption: yes; posting fails with a configuration error if absent.

## 4. User workflow

### Main flow

1. An accountant records a supplier payment with amount and cash/bank account.
2. They allocate the payment to one or more outstanding bills.
3. Posting creates a journal and reduces AP; unallocated amount remains visible.
4. AP views and aging reflect posted journal lines.

### Alternative and failure flows

- **Over-allocation:** rejected; no payment posted.
- **Closed period:** posting rejected.
- **No cash account:** posting rejected with configuration error.
- **Edit/delete posted payment:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-004-001 | Posted-only bills | A payment MUST allocate only to posted supplier bills. |
| BR-FIN-004-002 | Allocation limit | Allocation MUST NOT exceed the payment amount or bill outstanding. |
| BR-FIN-004-003 | Journal posting | Posting MUST create a balanced journal via FIN-002. |
| BR-FIN-004-004 | Immutability | Posted payments MUST NOT be edited or deleted. |
| BR-FIN-004-005 | Derived AP | AP balances MUST be derived from posted journal lines. |
| BR-FIN-004-006 | Organization scope | Payments and AP views MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current | Action | Next | Preconditions |
| ------- | ------ | ---- | ------------- |
| — | Create payment | DRAFT | Positive amount; supplier active |
| DRAFT | Post | POSTED | Valid allocations; open period; journal balanced |
| POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Supplier payments, allocations, generated journals, posted bill lines, audit entries.

### Side effects

- Posted journals reduce AP; stock is unchanged.

### Transaction expectations

- Payment posting, allocations, and journal creation MUST be atomic.

## 8. UI behavior

### Entry point

Finance → Supplier Payments; Finance → Payables.

### Main interface

- Payment form with supplier, amount, cash account, and allocation table.
- Detail with allocations, unallocated amount, and journal link.
- AP balance and aging views with as-of date.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- No success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/supplier-payments` | List payments | Filters |
| `POST /api/v1/supplier-payments` | Create draft | Supplier/amount validation |
| `GET /api/v1/supplier-payments/:id` | Detail | Allocations and unallocated amount |
| `POST /api/v1/supplier-payments/:id/post` | Post payment | Journal via FIN-002 |
| `GET /api/v1/payables` | Supplier balances | As-of date |
| `GET /api/v1/payables/aging` | AP aging | As-of date |

## 10. Acceptance criteria

### AC-FIN-004-001 — Payment allocation

```gherkin
Scenario: Pay part of a supplier bill
  Given a posted bill of 100 and a payment of 60
  When the payment is allocated and posted
  Then outstanding payable is 40
  And a balanced journal debits AP and credits cash
```

### AC-FIN-004-002 — Over-allocation

```gherkin
Scenario: Allocate more than outstanding
  Given a bill outstanding of 40
  When a payment allocates 50 to it
  Then the request is rejected
```

### AC-FIN-004-003 — Unallocated payment

```gherkin
Scenario: Record unallocated payment
  Given a payment of 100 with no allocations
  When it is posted
  Then the unallocated amount is 100 and appears in the detail view
```

## 11. Dependencies and related features

- PROC-004 supplier bills; FIN-001 accounts; FIN-002 journals; FIN-005/006 reports.

## 12. Non-functional considerations

- Decimal-safe money; concurrency-safe numbering; audit records.

## 13. Verification plan (test-first)

1. **Unit first:** allocation limits, outstanding and unallocated calculations.
2. **Integration:** atomic posting, over-allocation rejection, org scoping, immutability, derived AP.
3. **API:** permissions, validation, 400/403 responses.
4. **E2E:** bill → payment allocation → journal → AP balance and aging.

## 14. Implementation notes

- Reuse FIN-002 journal service; do not write ledger rows directly.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-004-1 and -2: partial allocations are allowed and a cash account is required per payment. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` supplier payments, allocations and derived AP; `apps/web` payment form.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: payment posting creates journal, allocation reduces payable, unallocated amount retained.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.