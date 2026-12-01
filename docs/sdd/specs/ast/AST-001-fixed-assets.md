# AST-001 — Fixed assets (lite)

> **Module:** Fixed Assets  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13, §24

---

## 1. Summary

### User problem

Capital assets are not tracked. There is no asset register or depreciation.

### Desired outcome

A lite fixed-asset register: asset records with cost, acquisition date, useful life, and straight-line depreciation, posting depreciation journals.

### Scope

**In scope**

- Asset record: code, name, category, cost, acquisition date, useful life (months), status.
- Straight-line depreciation; monthly depreciation journal (Dr Expense / Cr Accumulated Depreciation).
- Organization scoping and permissions.

**Out of scope**

- Revaluation, impairment, and disposal gains/losses automation.
- Tax depreciation and statutory reporting.
- Multi-currency assets.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant / Administrator | Maintain assets, post depreciation | `assets.manage`, `finance.post` |
| Viewer | View assets | `assets.view` |

## 3. Preconditions and assumptions

- Chart of accounts and periods exist (FIN-001, FIN-002).
- Straight-line method only.

### Open questions

- **OQ-1:** Depreciation frequency? Default: monthly.
- **OQ-2:** Disposal workflow now? Default: no (deferred).

## 4. User workflow

1. An accountant creates an asset.
2. The system computes monthly depreciation.
3. Posting depreciation creates a balanced journal.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-AST-001-001 | Org scope | Assets MUST be organization scoped. |
| BR-AST-001-002 | Balanced depreciation | Depreciation MUST post as a balanced journal. |
| BR-AST-001-003 | No over-depreciation | Accumulated depreciation MUST NOT exceed cost. |
| BR-AST-001-004 | Immutability | Posted depreciation MUST NOT be edited; corrections use reversal. |

## 6. Acceptance criteria

- Create an asset; post one month depreciation; journal balanced.
- Over-depreciation rejected.
- Cross-org access rejected.

## 7. Verification plan (test-first)

- Unit: straight-line depreciation + caps.
- Integration: asset + depreciation journal, org scoping.
- API: permissions.
- E2E: asset → depreciation → journal.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User approved at the gate. | User |

## 9. Completion record

- **Implemented in:** R4 — `apps/api` (fixed-asset register + capped straight-line depreciation journal, migration `0013_sour_the_hunter.sql`) and `apps/web` (module page).
- **Tests:** unit + integration (r4-modules) + API (r4-modules) + E2E (r4-modules-workflow). Full suite 274 tests pass.
- **Verified date:** 2026-12-01