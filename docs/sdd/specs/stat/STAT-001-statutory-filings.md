# STAT-001 — Statutory tax and payroll filings (GATED)

> **Module:** Compliance  
> **Status:** Draft — **Blocked pending jurisdiction review**  
> **Priority:** Post-P0 (gated)  
> **Owner:** Product / Engineering + Legal/Tax reviewer  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §26.3, §22

---

## 1. Summary

### User problem

Statutory tax and payroll filings (e.g., Bangladesh VAT, TDS, payroll returns) are not implemented. These require jurisdiction-specific legal and tax rules.

### Desired outcome

A compliance capability that produces jurisdiction-correct filings. **This spec cannot be implemented or claimed compliant without a jurisdiction-specific legal/tax review.**

### Scope (conditional)

- Tax code/rate configuration already exists (CONFIG-001) but is **not** a compliance statement.
- Statutory return generation would require: jurisdiction selection, rule tables, validation, and filing formats.

### Out of scope until gated

- Any claim of statutory compliance.
- Automatic filing submission.
- Payroll computation.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Tax reviewer | Define jurisdiction rules | Reviewer role |
| Accountant | Prepare filings | `stat.manage` |

## 3. Preconditions and assumptions

- A jurisdiction-specific legal/tax review is completed and documented.
- Rule tables are approved by the reviewer.

### Open questions

- **OQ-1:** Which jurisdiction(s)? Default: none until specified.
- **OQ-2:** Filing formats and deadlines? Default: TBD by reviewer.

## 4. User workflow (conditional)

1. Reviewer defines jurisdiction rules.
2. Accountant generates a draft filing.
3. Reviewer approves before any external use.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-STAT-001-001 | No compliance claim | The product MUST NOT claim statutory compliance without review. |
| BR-STAT-001-002 | Reviewer approval | Filings MUST be reviewer-approved before use. |
| BR-STAT-001-003 | Org scope | All data MUST be organization scoped. |

## 6. Acceptance criteria

- Blocked until jurisdiction review is recorded.
- No compliance claim in UI or docs.

## 7. Verification plan (test-first)

- To be defined after jurisdiction review.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Spec created as Blocked; no implementation until jurisdiction review. | Agent |

## 9. Completion record

- **Implemented in:** — (blocked)
- **Tests:** —
- **Verified date:** —