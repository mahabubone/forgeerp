# FIN-003 — Accounts receivable and customer balances

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §13.2, §13.5, §13.7, §13.8  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.6, §6.7

---

## 1. Summary

### User problem

The business needs to know who owes what, how long it has been outstanding, and that balances come from posted financial records rather than editable totals.

### Desired outcome

Accountants can view accounts-receivable balances by customer and an aged analysis derived from posted sales invoices and customer receipts.

### Scope

**In scope**

- Customer AR balance derived from posted invoice and receipt journal lines.
- Outstanding invoice view with due date, amount, applied receipts, and remaining amount.
- Basic AR aging buckets (current, 1–30, 31–60, 61–90, 90+ days) as of an as-of date.
- Drill-down links to invoices and receipts.

**Out of scope**

- Recording receipts and allocations (SALES-005 owns the documents).
- Credit-limit enforcement, dunning, and collections workflows.
- Statutory tax reporting and multi-currency aging.
- Editable balances or manual adjustments.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant / Finance Manager | Review AR and aging | `finance.view`, `sales.view` |
| Management Viewer | Read-only AR view | `finance.view` |
| Sales Executive | View own customer's outstanding invoices | `sales.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted sales invoices and receipts (SALES-005), chart of accounts with AR control account (FIN-001).

### Assumptions

- AR is derived from posted journal lines on the configured AR account, not from document totals alone.
- The as-of date controls aging buckets; future-dated entries are excluded from the as-of view.

### Open questions

- **OQ-FIN-003-1:** Is the AR account configurable per organization? Default assumption: yes, via an organization finance setting seeded with a standard AR account.
- **OQ-FIN-003-2:** Aging bucket boundaries fixed? Default assumption: yes, as listed above.

## 4. User workflow

### Main flow

1. An accountant opens Accounts Receivable and selects an as-of date.
2. The system computes each customer's outstanding balance from posted journals.
3. The aging view groups outstanding amounts into buckets.
4. The user opens an invoice or receipt to see the originating documents.

### Alternative and failure flows

- **No posted entries:** show zero balances and explicit empty state.
- **Unauthorized customer:** filtered out by organization scope.
- **Receipt posted without allocation:** shown as unallocated, not applied to AR.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-003-001 | Posted-only | AR balances MUST be derived from posted journal lines. |
| BR-FIN-003-002 | No editable total | The system MUST NOT expose an editable AR balance field. |
| BR-FIN-003-003 | Aging as-of | Aging MUST respect the selected as-of date. |
| BR-FIN-003-004 | Traceability | Each balance MUST drill down to invoices and receipts. |
| BR-FIN-003-005 | Organization scope | AR data MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

Read-only reporting view; no document lifecycle.

## 7. Data and business impact

### Records involved

- Posted journal lines on the AR account; invoice/receipt references; customer master data.

### Side effects

- None; reports are derived views.

### Transaction expectations

- No writes; queries MUST be scoped and deterministic for a given as-of date.

## 8. UI behavior

### Entry point

Finance → Receivables.

### Main interface

- Customer balance table with filters and as-of date.
- Aging table with buckets and totals.
- Links to related invoices and receipts.

### UI states and feedback

- Loading, empty, no-results, and error states.
- Empty data shown as zero, not an error.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/receivables` | Customer balances | As-of date filter; scoped |
| `GET /api/v1/receivables/aging` | Aging buckets | As-of date; totals reconcile |
| `GET /api/v1/receivables/customers/:id` | Customer detail | Outstanding invoices and applied receipts |

## 10. Acceptance criteria

### AC-FIN-003-001 — Derived balance

```gherkin
Scenario: Receipt reduces AR
  Given a posted invoice of 100 and a posted allocated receipt of 60
  When the receivables view is opened
  Then the customer balance is 40
  And the balance is derived from posted journals
```

### AC-FIN-003-002 — Aging

```gherkin
Scenario: Aging buckets
  Given an invoice 40 days past due and outstanding
  When aging is viewed as of today
  Then the amount appears in the 31–60 day bucket
```

### AC-FIN-003-003 — Empty state

```gherkin
Scenario: No receivables
  Given no posted invoices
  When the receivables view is opened
  Then balances display zero and no calculation error occurs
```

## 11. Dependencies and related features

- SALES-005 invoices/receipts; FIN-001 AR account; FIN-002 posted journals.

## 12. Non-functional considerations

- Decimal-safe aggregation; queries filter by organization and as-of date.

## 13. Verification plan (test-first)

1. **Unit first:** aging bucket assignment and balance aggregation helpers.
2. **Integration:** org scoping, derivation from posted journals, as-of filtering, empty state.
3. **API:** permissions, response shape, and status codes.
4. **E2E:** invoice → receipt → AR balance and aging.

## 14. Implementation notes

- Use a single reusable posting-line query for AR, AP, ledger, and trial balance.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-003-1 and -2: AR account is configurable per organization and aging buckets are fixed. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` derived AR balances and aging; `apps/web` report integration.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: balance derived from posted documents and aging as-of filtering.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.