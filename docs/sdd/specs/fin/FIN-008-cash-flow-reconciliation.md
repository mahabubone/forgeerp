# FIN-008 — Cash flow and bank reconciliation

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §13.2, §13.6, §22, §26.3  
> **Related blueprint sections:** `docs/product-blueprint.md` §4.5, §6.6

---

## 1. Summary

### User problem

Finance depth is limited to the P0 statements. There is no cash-flow view and no way to reconcile a cash/bank account balance to a statement, and statutory filing automation is explicitly excluded.

### Desired outcome

An accountant can view a cash-flow statement derived from posted journals and perform a manual bank reconciliation for a cash/bank account by matching statement lines to posted transactions.

### Scope

**In scope**

- Cash-flow statement derived from posted journals, grouped by operating/investing/financing using account classification.
- Manual bank reconciliation: opening balance, statement lines (date, description, amount), match to posted journals/receipts/payments, and a reconciliation status with difference.
- Organization scoping, permissions, audit.

**Out of scope**

- Bank feeds and automatic statement import.
- Statutory tax filing, payroll, and jurisdiction-specific compliance (require separate research and review per `product-specs.md` §26.3; not claimed as compliant).
- Consolidation and advanced treasury.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant | Prepare reconciliations, view cash flow | `finance.manage`, `finance.view` |
| Viewer | View cash flow and reconciliation status | `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Cash/bank accounts exist (FIN-007).
- Posted journals, receipts, and payments exist (FIN-002, FIN-003, FIN-004).

### Assumptions

- Cash-flow classification is derived from account type/group; accounts without a class default to operating.
- Reconciliation is manual; no external statement feed.

### Open questions

- **OQ-1:** Should cash flow use the direct or indirect method? Default assumption: indirect, derived from posted journals.
- **OQ-2:** Should reconciliation lock the matched transactions? Default assumption: matching is a reference link only; it does not alter posted records.
- **OQ-3:** Statutory filing is out of scope; confirm this remains deferred pending jurisdiction review. Default assumption: deferred.

## 4. User workflow

### Main flow

1. An accountant opens Finance → Cash Flow, selects a period, and views operating/investing/financing totals.
2. The accountant opens a cash/bank account, enters the statement opening balance and statement lines, and matches lines to posted transactions.
3. The system shows the reconciled balance and any difference.

### Alternative and failure flows

- **Unmatched difference:** reconciliation remains open with a visible difference.
- **No posted transactions:** empty reconciliation with opening balance only.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-008-001 | Posted basis | Cash flow MUST derive only from posted journals. |
| BR-FIN-008-002 | Classification | Each cash-flow line MUST be classified as operating, investing, or financing. |
| BR-FIN-008-003 | Reconciliation basis | Reconciliation MUST compare the statement balance to posted transactions. |
| BR-FIN-008-004 | No mutation | Reconciliation MUST NOT modify posted journals or receipts/payments. |
| BR-FIN-008-005 | Org scope | All data MUST be organization scoped. |
| BR-FIN-008-006 | No statutory claim | The product MUST NOT claim statutory compliance from this feature. |

## 6. Lifecycle and status transitions

| Current status | User action | Next status | Preconditions / restrictions |
| -------------- | ----------- | ----------- | ---------------------------- |
| (none) | Create reconciliation | Open | Account and opening balance provided |
| Open | Match lines | Reconciled | Difference is zero |
| Reconciled | Reopen | Open | `finance.manage` |

## 7. Data and business impact

### Records involved

- Bank reconciliation header/lines, match references, cash-flow report (derived, not persisted), audit entries.

### Side effects

- None to posted financial records; reconciliation is a reference layer.

### Transaction expectations

- Reconciliation create/update MUST be atomic; no posted-record changes.

## 8. UI behavior

### Entry point

Finance → Cash Flow; Finance → Cash/Bank Accounts → Reconcile.

### Main interface

- Cash-flow statement table; reconciliation workspace with statement lines and match actions.

### UI states and feedback

- Loading, empty, unmatched-difference warning, success.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/reports/cash-flow` | Cash-flow statement | Period scoped; classified totals |
| `GET /api/v1/cash-bank-accounts/{id}/reconciliation` | Latest reconciliation | Status and difference |
| `POST /api/v1/cash-bank-accounts/{id}/reconciliations` | Create reconciliation | Opening balance, statement lines |
| `POST /api/v1/reconciliations/{id}/match` | Match a statement line | Links to a posted transaction |

## 10. Acceptance criteria

### AC-FIN-008-001 — Cash flow from posted journals

```gherkin
Scenario: Cash flow reflects posted journals
  Given posted receipts and payments in a period
  When the cash-flow statement is requested
  Then operating, investing, and financing totals reconcile to posted journals
```

### AC-FIN-008-002 — Reconciliation difference

```gherkin
Scenario: Reconciliation shows difference
  Given a statement opening balance and lines
  When lines are matched to posted transactions
  Then the reconciliation shows the remaining difference
```

### AC-FIN-008-003 — No mutation

```gherkin
Scenario: Reconciliation does not change posted records
  Given posted journals
  When a reconciliation is prepared and matched
  Then no posted journal or receipt/payment is modified
```

## 11. Dependencies and related features

- FIN-002 (journals), FIN-003/004 (receipts/payments), FIN-006 (statements), FIN-007 (cash/bank accounts).

## 12. Non-functional considerations

- Exact decimal arithmetic; read-only derivation for cash flow.
- Statutory compliance is explicitly not claimed.

## 13. Verification plan

- [ ] Unit tests for cash-flow classification and reconciliation difference.
- [ ] Integration tests for derived cash flow and reconciliation matching without mutation.
- [ ] API tests for permissions and period scoping.
- [ ] E2E: post transactions → cash flow → reconcile account.

## 14. Implementation notes

- Derive cash flow from posted journals by account classification; do not persist a parallel ledger.
- Reconciliation stores statement lines and match references only.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User accepted defaults at the approval gate. | User |

## 16. Completion record

- **Implemented in:** P3 — `apps/api` (cash-flow service, reconciliation service/controller, migration `0011_melted_hellfire_club.sql`) and `apps/web` (Finance → Cash Flow, Reconciliations).
- **Tests:** 2 unit (cash-flow-math), 3 integration (finance-depth), 3 API (finance-depth), 1 E2E (finance-depth-workflow). Full suite 253 tests pass.
- **Verified date:** 2026-12-01