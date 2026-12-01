# FIN-010 — Manual bank statement import

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13.2, §22; [`FIN-008-cash-flow-reconciliation.md`](./FIN-008-cash-flow-reconciliation.md)

---

## 1. Summary

### User problem

Bank reconciliation (FIN-008) requires manual entry of statement lines. There is no way to import a statement from a file or pasted text, and no external bank feed.

### Desired outcome

An accountant can import statement lines from a CSV file or pasted text into a reconciliation, then match them to posted transactions. No external feed integration.

### Scope

**In scope**

- Import statement lines (date, description, amount) from CSV upload or pasted text into an existing reconciliation.
- Parse and validate rows; show errors for invalid rows; skip duplicates.
- Lines become reconcilable statement lines in FIN-008.
- Organization scoping and permissions.

**Out of scope**

- External bank feeds / APIs.
- Automatic statement download.
- Multi-account bulk import and format mapping UI.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant | Import statement lines | `finance.manage` |
| Viewer | View reconciliations | `finance.view` |

## 3. Preconditions and assumptions

- A reconciliation exists (FIN-008).
- CSV format: `date,description,amount` (header optional).

### Open questions

- **OQ-1:** CSV only or also paste? Default: both.
- **OQ-2:** Duplicate handling? Default: skip exact duplicates.

## 4. User workflow

1. An accountant opens a reconciliation.
2. Uploads a CSV or pastes rows.
3. The system parses, reports invalid rows, and adds valid lines.
4. The accountant matches lines to posted transactions.

### Alternative and failure flows

- **Invalid rows:** reported; valid rows still imported.
- **No reconciliation:** import disabled.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-010-001 | Posted basis | Imported lines MUST NOT change posted records. |
| BR-FIN-010-002 | Validation | Invalid rows MUST be reported and not imported. |
| BR-FIN-010-003 | Org scope | Imports MUST be organization scoped. |
| BR-FIN-010-004 | No feed | The feature MUST NOT depend on an external feed. |

## 6. Acceptance criteria

- Import a CSV with valid and invalid rows; valid lines added, invalid reported.
- Imported lines are matchable in FIN-008.
- Cross-org access rejected.

## 7. Verification plan (test-first)

- Unit: CSV parse + row validation + duplicate detection.
- Integration: import into a reconciliation, org scoping.
- API: permissions, invalid input.
- E2E: import CSV → match line → reconciliation difference updates.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 9. Completion record

- **Implemented in:** R6a — `apps/api` (statement-import parser + ReconciliationService.importLines, endpoint `POST /reconciliations/:id/import`) and `apps/web` (import box on Reconciliations).
- **Tests:** 3 unit (statement-import), 2 integration, 3 API, 1 E2E (statement-import-workflow). Full suite 283 tests pass.
- **Verified date:** 2026-12-01