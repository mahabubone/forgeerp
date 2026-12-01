# FIN-005 — General Ledger and Trial Balance

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §13.5, §13.7, §13.8  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.6, §9.1

---

## 1. Summary

### User problem

Accountants need to inspect account activity and verify that posted debits and credits reconcile before preparing statements.

### Desired outcome

The General Ledger shows posted journal lines by account and date range; Trial Balance shows debit and credit totals per account with totals that reconcile.

### Scope

**In scope**

- General Ledger query: account, period/date range, journal reference, line memo, debit/credit.
- Trial Balance: account, opening/debit/credit/closing balances for a date range, with equal total debits and credits.
- Derived only from posted journal lines; organization scoped.

**Out of scope**

- Manual ledger adjustments or editable totals.
- Budget comparisons and multi-currency ledgers.
- Cash Flow reporting and statutory filings.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant / Finance Manager | Inspect ledger and trial balance | `finance.view` |
| Management Viewer | Read-only reports | `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Posted journal lines from FIN-002 and generated entries from SALES-005/FIN-004.

### Assumptions

- A date range selects entries by posting date; no unposted data is included.
- Balances use account type to determine normal debit/credit presentation.

### Open questions

- **OQ-FIN-005-1:** Is opening balance required? Default assumption: derived from posted entries before the range start; zero when none.
- **OQ-FIN-005-2:** Are inactive accounts included? Default assumption: yes when they have posted lines in the range.

## 4. User workflow

### Main flow

1. An accountant selects a date range (and optional account).
2. The system displays ledger lines or trial-balance rows derived from posted entries.
3. The user verifies totals reconcile and drills into journal detail.

### Alternative and failure flows

- **No posted entries:** show zero totals and explicit empty state.
- **Unauthorized scope:** filtered out; no cross-organization data.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-005-001 | Posted-only | Ledger and trial balance MUST use only posted journal lines. |
| BR-FIN-005-002 | Balanced totals | Trial Balance total debits MUST equal total credits. |
| BR-FIN-005-003 | Derived values | No manually maintained totals MAY be shown. |
| BR-FIN-005-004 | Scope | Reports MUST be scoped to the active organization and date range. |

## 6. Lifecycle and status transitions

Read-only reports; no lifecycle.

## 7. Data and business impact

### Records involved

- Posted journal lines and accounts.

### Side effects

- None.

### Transaction expectations

- No writes; deterministic queries for the same scope and range.

## 8. UI behavior

### Entry point

Finance → General Ledger; Finance → Trial Balance.

### Main interface

- Filter bar with date range and account; tables with sortable columns; links to journal detail.
- Trial Balance shows totals row with reconciliation indicator.

### UI states and feedback

- Loading, empty, no-results, and error states; zero shown as zero.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/general-ledger` | Ledger lines | Date range, account filter |
| `GET /api/v1/trial-balance` | Trial balance | Date range; totals reconcile |

## 10. Acceptance criteria

### AC-FIN-005-001 — Ledger from postings

```gherkin
Scenario: Ledger shows posted lines
  Given a posted journal with two lines
  When the ledger is viewed for that period
  Then both lines appear with correct debit and credit values
```

### AC-FIN-005-002 — Trial balance reconciles

```gherkin
Scenario: Trial balance totals
  Given several posted journals
  When trial balance is viewed
  Then total debits equal total credits
```

### AC-FIN-005-003 — Empty state

```gherkin
Scenario: No posted entries
  Given no posted journals in the range
  When trial balance is viewed
  Then totals are zero and no error is shown
```

## 11. Dependencies and related features

- FIN-001 accounts/periods; FIN-002 journals; SALES-005/FIN-004 generated entries.

## 12. Non-functional considerations

- Decimal-safe aggregation; pagination for large ledgers.

## 13. Verification plan (test-first)

1. **Unit first:** balance aggregation and normal-side presentation.
2. **Integration:** org scoping, date filters, reconciliation, empty state.
3. **API:** permissions and response shape.
4. **E2E:** post journals → ledger → trial balance reconciliation.

## 14. Implementation notes

- One shared query helper should feed ledger, trial balance, and statements.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-005-1 and -2: opening balances derive from posted entries and inactive accounts with postings are included. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` ledger and trial balance from posted journal lines; `apps/web` Reports page.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: ledger lines from postings and trial balance debits equal credits.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.