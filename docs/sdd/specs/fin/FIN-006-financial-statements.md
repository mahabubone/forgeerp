# FIN-006 — Financial statements and inventory valuation

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §11.6, §13.7, §13.8  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.6, §9.1

---

## 1. Summary

### User problem

Management needs profit and financial position derived from posted records, plus an explainable stock valuation, without manually maintained totals.

### Desired outcome

Profit and Loss, Balance Sheet, and Inventory Valuation reports are generated from posted journal lines and stock balances for a selected period and as-of date.

### Scope

**In scope**

- Profit and Loss: revenue and expense accounts with totals and net result for a date range.
- Balance Sheet: assets, liabilities, and equity as of a date; verification that assets equal liabilities plus equity.
- Inventory Valuation: on-hand quantity and average cost from stock balances, by product/warehouse, with total.
- Clear period/as-of date, organization scope, and currency labels on every report.

**Out of scope**

- Cash Flow reporting (classification not reliable in P0), statutory filings, and consolidation.
- Multi-currency translation, budget comparisons, and intercompany eliminations.
- Reorder alerts and stock movement reporting (already in INV-002).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant / Finance Manager | Review statements | `finance.view` |
| Management Viewer | Read-only statements | `finance.view` |
| Warehouse user | View inventory valuation | `inventory.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted journals (FIN-002), accounts (FIN-001), stock balances with weighted-average cost (INV-002).

### Assumptions

- Retained earnings are not automatically computed; balance-sheet equality is validated against posted equity and current-period result from P&L.
- Inventory valuation uses stored average cost; no additional landed-cost allocation.

### Open questions

- **OQ-FIN-006-1:** Does the Balance Sheet include the current period result in equity? Default assumption: yes, as a derived "current period result" line for verification; no permanent closing entry.
- **OQ-FIN-006-2:** Is inventory valuation tied to the GL inventory account? Default assumption: informational only; no automatic reconciliation posting in P0.

## 4. User workflow

### Main flow

1. An accountant selects a period or as-of date.
2. The system generates P&L from posted revenue/expense lines, Balance Sheet from posted asset/liability/equity lines, and Inventory Valuation from stock balances.
3. The user checks that totals reconcile and drills into ledger lines.

### Alternative and failure flows

- **No posted entries:** reports show zero/empty state without error.
- **Unbalanced source data:** show an explicit warning rather than presenting misleading figures.
- **Unauthorized scope:** filtered out by organization.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-006-001 | Posted-only statements | P&L and Balance Sheet MUST derive from posted journal lines. |
| BR-FIN-006-002 | No misleading figures | If source data cannot reconcile, the report MUST show an explicit warning. |
| BR-FIN-006-003 | Valuation basis | Inventory valuation MUST use on-hand and weighted-average cost. |
| BR-FIN-006-004 | Scope labels | Reports MUST show period/as-of date, organization, and currency. |
| BR-FIN-006-005 | Organization scope | Reports MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

Read-only reports; no lifecycle.

## 7. Data and business impact

### Records involved

- Posted journal lines, accounts, stock balances.

### Side effects

- None.

### Transaction expectations

- No writes; deterministic report queries.

## 8. UI behavior

### Entry point

Finance → Financial Reports.

### Main interface

- Report selector (P&L, Balance Sheet, Inventory Valuation), date filters, scope header, and tables.
- Reconciliation indicators for Balance Sheet and P&L totals.

### UI states and feedback

- Loading, empty, warning for unreconciled data, and error states.
- No decorative KPIs unrelated to source records.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/reports/profit-and-loss` | P&L for range | Revenue, expense, net result |
| `GET /api/v1/reports/balance-sheet` | Balance sheet as of date | Assets/liabilities/equity and reconciliation flag |
| `GET /api/v1/reports/inventory-valuation` | Valuation as of date | Product/warehouse quantities, costs, total |

## 10. Acceptance criteria

### AC-FIN-006-001 — P&L

```gherkin
Scenario: Profit and loss from posted entries
  Given posted revenue 500 and expense 300
  When P&L is viewed for that period
  Then revenue is 500, expenses 300, and net result 200
```

### AC-FIN-006-002 — Balance Sheet

```gherkin
Scenario: Balance sheet reconciliation
  Given posted assets 1000, liabilities 400 and equity 600
  When the balance sheet is viewed
  Then assets equal liabilities plus equity and reconciliation is shown
```

### AC-FIN-006-003 — Inventory valuation

```gherkin
Scenario: Value stock
  Given a stock balance of 10 at average cost 100
  When inventory valuation is viewed
  Then the product line shows quantity 10, cost 100, and value 1000
```

## 11. Dependencies and related features

- FIN-001/002/005 accounts, journals, ledger; INV-002 stock balances; SALES-005/FIN-004 generated journals.

## 12. Non-functional considerations

- Decimal-safe aggregation; clear scope labels; no unsupported compliance claim.

## 13. Verification plan (test-first)

1. **Unit first:** P&L net result, balance-sheet equality, valuation multiplication.
2. **Integration:** derived-from-posted behavior, org scoping, empty state, reconciliation warning.
3. **API:** permissions, response shape, scope labels.
4. **E2E:** post journals and hold stock → statements and valuation reflect source records.

## 14. Implementation notes

- Reuse the FIN-005 posting-line query; do not maintain statement totals in tables.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-006-1 and -2: balance sheet includes a derived current-period result line and inventory valuation is informational only. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` P&L, balance sheet and inventory valuation reports; `apps/web` Reports page.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: P&L net result, balance sheet reconciliation, and inventory valuation from stock balances.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.