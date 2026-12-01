# TRE-002 — Multi-entity consolidation (lite)

> **Module:** Treasury / Consolidation  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13.2, §22; [`TRE-001-bank-feeds-consolidation.md`](./TRE-001-bank-feeds-consolidation.md); [`FIN-009-multi-currency.md`](../fin/FIN-009-multi-currency.md)

---

## 1. Summary

### User problem

Each organization is a separate tenant. There is no way to view consolidated financials across a parent and its subsidiaries in one group currency.

### Desired outcome

A lite consolidation: define a parent organization with child organizations, and produce a consolidated trial balance / P&L / balance sheet in a group currency using existing exchange rates. No intercompany eliminations in this slice.

### Scope

**In scope**

- Group structure: a parent organization with child organizations (membership-based access).
- Consolidated reports (trial balance, P&L, balance sheet) aggregating child organizations into the group currency (FIN-009 rates).
- Organization scoping: only members of the parent (and permitted children) may view a group.
- Read-only consolidation; no postings.

**Out of scope**

- Intercompany eliminations and investment/equity accounting.
- Minority interests and goodwill.
- Statutory group reporting.
- Bank feeds (see TRE-001).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Group Accountant / Administrator | Define group, view consolidation | `consol.manage` / `consol.view` |
| Viewer | View permitted groups | `consol.view` |

## 3. Preconditions and assumptions

- Parent and child organizations exist, with memberships.
- Exchange rates exist for non-group currencies (FIN-009).

### Open questions

- **OQ-1:** Group currency default? Default: parent base currency.
- **OQ-2:** Eliminations now? Default: no (deferred).
- **OQ-3:** Who may define groups? Default: parent `org.manage` + `consol.manage`.

## 4. User workflow

1. A group administrator defines a parent and adds child organizations.
2. An accountant selects a period and group currency.
3. The system aggregates child ledgers into a consolidated report.

### Alternative and failure flows

- **Missing rate:** consolidation rejected for that currency.
- **No access to a child:** child excluded or access denied.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-TRE-002-001 | Group access | Only parent-permitted users MAY view a group. |
| BR-TRE-002-002 | Posted basis | Consolidation MUST derive only from posted journals. |
| BR-TRE-002-003 | Group currency | Reports MUST be presented in the group currency using FIN-009 rates. |
| BR-TRE-002-004 | No eliminations | The slice MUST NOT perform intercompany eliminations. |
| BR-TRE-002-005 | Org scope | Each child's data MUST remain organization scoped. |

## 6. Acceptance criteria

- Define a parent with two children; consolidated trial balance equals the sum (converted).
- Missing rate rejected.
- A user without parent access cannot view the group.

## 7. Verification plan (test-first)

- Unit: consolidation aggregation + currency conversion.
- Integration: group definition, aggregation across children, access scoping.
- API: permissions, missing-rate rejection.
- E2E: two children → consolidated report.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 9. Completion record

- **Implemented in:** R6b — `apps/api` (consolidation service/controller, migration `0014_high_photon.sql`) and `apps/web` (Treasury → Consolidation).
- **Tests:** 1 unit (consolidation-math), 1 integration, 3 API, 1 E2E (consolidation-workflow). Full suite 289 tests pass.
- **Verified date:** 2026-12-01