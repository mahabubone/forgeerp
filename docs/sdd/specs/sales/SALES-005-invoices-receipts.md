# SALES-005 — Sales invoices and customer receipts

> **Module:** Sales / Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §9.3, §9.5, §9.7, §13.6, §13.8  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.2, §6.6

---

## 1. Summary

### User problem

Delivered quantities must become customer invoices, and customer payments must reduce outstanding receivables through traceable documents and accounting entries.

### Desired outcome

A sales user can create and post an invoice from eligible delivered quantities; an accountant can record a customer receipt and allocate it to outstanding invoices. Posting creates balanced journal entries through FIN-002.

### Scope

**In scope**

- Sales invoice header: number, customer, order/delivery references, invoice date, due date, currency, status.
- Invoice lines with product, quantity, unit price, discount/tax where applicable, line totals.
- Invoice posting: creates a balanced journal entry (debit AR, credit revenue and tax) with source link.
- Customer receipt: number, customer, receipt date, amount, optional allocations to invoices; unallocated amount remains visible.
- Receipt posting: creates a balanced journal entry (debit cash/bank, credit AR).
- Immutable posted invoices/receipts.

**Out of scope**

- Credit notes, refunds, and returns.
- Automatic invoicing on delivery posting.
- Statutory tax calculation and filing; tax is a configurable rate on an invoice line.
- Multi-currency and exchange rates.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Sales Executive | Create invoices from deliveries | `sales.create`, `sales.view` |
| Accountant | Post invoices, record and allocate receipts | `finance.post`, `finance.view` |
| Management Viewer | View invoices/receipts | `sales.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted deliveries (SALES-004), active customer (BP-001), accounts and open period (FIN-001/002).

### Assumptions

- Billing policy in P0: invoice only delivered quantity; no invoice before delivery.
- Receipt allocation is FIFO by invoice due date unless the user specifies allocations.
- If no explicit cash account exists, posting is rejected with a clear configuration error.

### Open questions

- **OQ-SALES-005-1:** Can an invoice include partially delivered quantities? Default assumption: yes, per delivery line.
- **OQ-SALES-005-2:** Is tax required? Default assumption: optional single rate with a configurable tax account.

## 4. User workflow

### Main flow

1. A sales user creates an invoice from eligible delivered lines.
2. The system snapshots quantities/prices and computes totals.
3. An accountant posts the invoice; FIN-002 creates the balancing journal.
4. An accountant records a customer receipt and allocates it to outstanding invoices.
5. Posting the receipt creates its journal and reduces outstanding receivable.

### Alternative and failure flows

- **No eligible delivered quantity:** invoice creation rejected.
- **Unbalanced generated journal:** posting rejected; no journal written.
- **Closed period:** posting rejected.
- **Over-allocation:** rejected; unallocated amount remains.
- **Edit/delete posted documents:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-SALES-005-001 | Delivery-based billing | Invoice quantity MUST NOT exceed eligible delivered quantity. |
| BR-SALES-005-002 | Posting via journals | Invoice and receipt posting MUST create balanced journals through FIN-002. |
| BR-SALES-005-003 | Immutability | Posted invoices and receipts MUST NOT be edited or deleted. |
| BR-SALES-005-004 | Allocation limit | Allocated receipt amount MUST NOT exceed the receipt or invoice outstanding amount. |
| BR-SALES-005-005 | Unallocated visibility | Unallocated receipt amounts MUST remain identifiable. |
| BR-SALES-005-006 | Decimal-safe money | All monetary values MUST use exact decimals. |
| BR-SALES-005-007 | Organization scope | Invoices and receipts MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Document | Current | Action | Next | Preconditions |
| -------- | ------- | ------ | ---- | ------------- |
| Invoice | — | Create | DRAFT | Eligible delivery |
| Invoice | DRAFT | Post | POSTED | Balanced journal, open period |
| Receipt | — | Create | DRAFT | Positive amount |
| Receipt | DRAFT | Post | POSTED | Allocation valid; journal posted |
| Posted | POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Invoices/lines, receipts/allocations, generated journals (FIN-002), audit entries.

### Side effects

- Posted journals feed AR and reports; stock is unchanged.

### Transaction expectations

- Invoice posting and journal creation MUST be atomic.
- Receipt posting, allocations, and journal creation MUST be atomic.

## 8. UI behavior

### Entry point

Sales → Sales Invoices; Sales → Customer Receipts.

### Main interface

- Invoice form with eligible deliveries and line quantities; detail with totals, status, and journal link.
- Receipt form with amount and allocation table; detail with allocated/unallocated amounts.
- Post actions with confirmation.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- No success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/sales-invoices` | List invoices | Filters |
| `POST /api/v1/sales-invoices` | Create draft | Delivery references |
| `GET /api/v1/sales-invoices/:id` | Detail | Lines, totals, journal link |
| `POST /api/v1/sales-invoices/:id/post` | Post invoice | Journal via FIN-002 |
| `GET /api/v1/customer-receipts` | List receipts | Filters |
| `POST /api/v1/customer-receipts` | Create draft | Positive amount |
| `GET /api/v1/customer-receipts/:id` | Detail | Allocations and unallocated amount |
| `POST /api/v1/customer-receipts/:id/post` | Post receipt | Journal and allocations |

## 10. Acceptance criteria

### AC-SALES-005-001 — Invoice from delivery

```gherkin
Scenario: Invoice and post a delivery
  Given a posted delivery of 4 units
  When an invoice for 4 units is created and posted
  Then a balanced journal exists with AR debited and revenue credited
  And the invoice links to the delivery and journal
```

### AC-SALES-005-002 — Receipt allocation

```gherkin
Scenario: Allocate a customer receipt
  Given an outstanding invoice of 100 and a receipt of 60
  When the receipt is posted with allocation to that invoice
  Then outstanding receivable is 40
  And the receipt journal debits cash and credits AR
```

### AC-SALES-005-003 — Over-allocation

```gherkin
Scenario: Allocate more than outstanding
  Given an invoice outstanding of 40 and a receipt of 100
  When an allocation of 50 to that invoice is submitted
  Then the request is rejected
```

### AC-SALES-005-004 — Immutability

```gherkin
Scenario: Edit a posted invoice
  Given a POSTED invoice
  When an edit request is sent
  Then the backend rejects it
```

## 11. Dependencies and related features

- SALES-002/004 orders and deliveries; BP-001 customers; FIN-001/002 accounts, periods, journals; FIN-003 AR views.

## 12. Non-functional considerations

- Monetary values use exact decimals; document numbers concurrency-safe.

## 13. Verification plan (test-first)

1. **Unit first:** invoice totals, allocation limits, outstanding calculation.
2. **Integration:** atomic posting with journals, org scoping, immutability, over-allocation rejection, duplicate source prevention.
3. **API:** permissions, validation, 400/403 responses.
4. **E2E:** delivery → invoice → journal → receipt allocation → outstanding reduced → ledger.

## 14. Implementation notes

- Use FIN-002 journal service for all generated entries; never write ledger rows directly.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-SALES-005-1 and -2: invoices may cover partially delivered lines and tax is an optional configurable rate. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` sales invoices, customer receipts, allocations and generated journals; `apps/web` invoice/receipt forms.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: invoice from posted delivery creates journal, receipt allocation reduces outstanding receivable, over-allocation rejected.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.