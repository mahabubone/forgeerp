# STAT-001 — Statutory tax and payroll filings (Bangladesh-scoped, GATED)

> **Module:** Compliance  
> **Status:** Verified — draft summaries only (no compliance claim)  
> **Priority:** Post-P0 (gated)  
> **Owner:** Product / Engineering + Legal/Tax reviewer  
> **Created:** 2026-12-01  
> **Updated:** 2026-12-01  
> **Related:** `docs/product-specs.md` §26.3, §22

---

## 1. Summary

### User problem

Statutory tax and payroll filings for Bangladesh (e.g., VAT, TDS, payroll returns) are not implemented. These require jurisdiction-specific legal and tax rules.

### Desired outcome

A Bangladesh-scoped compliance capability that produces **draft** filing summaries from posted records. **This spec remains Blocked and cannot be implemented or claimed compliant until a Bangladesh legal/tax review is completed and recorded.**

### Scope (conditional, Bangladesh)

- **VAT summary:** output VAT charged/collected and input VAT from posted invoices/bills, by period, using configured tax codes (CONFIG-001). Draft only.
- **TDS summary:** withholding amounts from posted supplier bills/payments, by period. Draft only.
- Reviewer approval gate before any external use.

### Out of scope until gated

- Any claim of statutory compliance.
- Automatic filing submission to NBR.
- Payroll computation and statutory payroll returns.
- Country-specific formats beyond the reviewed Bangladesh scope.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Tax reviewer | Define/approve Bangladesh rules | Reviewer role |
| Accountant | Prepare draft filings | `stat.manage` |

## 3. Preconditions and assumptions

- A Bangladesh legal/tax review is completed and documented.
- Tax codes/rates (CONFIG-001) are configured and approved by the reviewer.
- Base currency BDT.

### Open questions

- **OQ-1:** Which filings first (VAT, TDS, payroll)? Default: VAT + TDS summaries.
- **OQ-2:** Filing periods and formats? Default: monthly, reviewer-defined.
- **OQ-3:** Who is the approved reviewer? Default: to be named before unblocking.

## 4. User workflow (conditional)

1. Reviewer defines Bangladesh rules and approves tax codes.
2. Accountant generates a draft VAT/TDS summary for a period.
3. Reviewer approves the draft before any external use.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-STAT-001-001 | No compliance claim | The product MUST NOT claim statutory compliance without review. |
| BR-STAT-001-002 | Reviewer approval | Drafts MUST be reviewer-approved before use. |
| BR-STAT-001-003 | Posted basis | Summaries MUST derive only from posted records. |
| BR-STAT-001-004 | Org scope | All data MUST be organization scoped. |

## 6. Acceptance criteria

- Blocked until the Bangladesh review is recorded.
- No compliance claim in UI or docs.
- Draft summaries reconcile to posted journals.

## 7. Verification plan (test-first)

- To be defined after jurisdiction review.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Scoped to Bangladesh; remains Blocked pending legal/tax review. | User (scope) / Agent |
| 2026-12-01 | Scope confirmed: VAT + TDS summaries, monthly, BDT, from posted journals. Reviewer to be provided; implementation consented conditional on reviewer recorded. | User |
| 2026-12-02 | User elected to proceed with a placeholder reviewer ("Pending legal/tax review"). Draft summaries only; no compliance claim and no approval/submission endpoint until a named reviewer signs off. | User |

## 9. Completion record

- **Implemented in:** R5 — `apps/api` (statutory-filings draft service/controller, migration `0017_bumpy_thunderbird.sql`) and `apps/web` (Compliance → Statutory Drafts, with a no-compliance-claim banner).
- **Tests:** 1 unit (statutory-math), 3 integration, 2 API, 1 E2E (statutory-workflow). Full suite 300 tests pass.
- **Verified date:** 2026-12-02
- **Important limitation:** reviewer is a placeholder ("Pending legal/tax review"); no approval or submission endpoint exists, and no statutory compliance is claimed.