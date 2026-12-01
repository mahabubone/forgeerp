# FIN-001 — Chart of Accounts and accounting periods

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §7.3, §13.2, §13.3, §13.5, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.6, §6.11

---

## 1. Summary

### User problem

Financial records need a stable, organization-owned account structure and controlled periods before journals can be posted.

### Desired outcome

An administrator can maintain a chart of accounts with standard groups and accounting periods with explicit open/closed status. Codes are unique, and closed periods reject ordinary posting.

### Scope

**In scope**

- Accounts: code, name, type (Asset, Liability, Equity, Revenue, Expense), status, one-level parent/group, cash/bank flag.
- Accounting periods: code, start/end dates, status (Open/Closed), unique per organization.
- Account and period listing with filters.

**Out of scope**

- Multi-level account hierarchies and dimensional accounting.
- Statutory chart templates and tax filing.
- Intercompany consolidation and multi-currency ledgers.
- Automatic account creation from operational documents.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Administrator / Accountant | Maintain accounts and periods | `finance.manage` |
| Accountant / Management Viewer | View accounts and periods | `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization from S1; organization base currency from configuration.

### Assumptions

- Account codes are unique within the organization.
- A parent account, when set, is one level only and of a compatible type.
- Periods are explicit; no automatic period generation is implied.

### Open questions

- **OQ-FIN-001-1:** Is a parent account required? Default assumption: optional; grouping is for reporting only.
- **OQ-FIN-001-2:** Can a period with posted entries be closed? Default assumption: yes; closing prevents new ordinary postings but does not alter existing entries.

## 4. User workflow

### Main flow

1. An administrator creates accounts for the standard groups and optional cash/bank accounts.
2. They create accounting periods with start/end dates.
3. The system validates code uniqueness and compatible parent type.
4. Journals (FIN-002) use these accounts and check period status at posting.

### Alternative and failure flows

- **Duplicate code:** rejected.
- **Closed period posting:** rejected by the journal service.
- **Account with posted entries:** cannot be hard-deleted; deactivate instead.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-001-001 | Unique account code | Account codes MUST be unique within the organization. |
| BR-FIN-001-002 | Valid types | Account type MUST be one of the five standard groups. |
| BR-FIN-001-003 | Compatible parent | A parent MUST be active and of the same type. |
| BR-FIN-001-004 | No hard delete | An account with posted journal lines MUST NOT be hard-deleted. |
| BR-FIN-001-005 | Unique period | Accounting period codes MUST be unique within the organization. |
| BR-FIN-001-006 | Period control | Only Open periods MAY accept ordinary journal postings. |
| BR-FIN-001-007 | Organization scope | Accounts and periods MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Entity | Current | Action | Next | Preconditions |
| ------ | ------- | ------ | ---- | ------------- |
| Account | — | Create | Active | Valid code and type |
| Account | Active | Deactivate | Inactive | No new postings |
| Period | — | Create | Open | Valid unique dates/code |
| Period | Open | Close | Closed | Authorized; posted entries unchanged |
| Period | Closed | Reopen | Open | Authorized; audit recorded |

## 7. Data and business impact

### Records involved

- Accounts, accounting periods, audit entries.

### Side effects

- None on stock; enables journal posting validation and report grouping.

### Transaction expectations

- Account/period creation with audit record MUST be atomic.

## 8. UI behavior

### Entry point

Settings → Chart of Accounts and Fiscal Periods.

### Main interface

- Account list with type/status filters; form with code, name, type, parent, cash/bank flag.
- Period list with status filter; form with code and dates; open/close actions.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirm before close/deactivate.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/accounts` | List accounts | Type/status filters |
| `POST /api/v1/accounts` | Create account | Unique code; `finance.manage` |
| `PATCH /api/v1/accounts/:id` | Update/deactivate | No hard delete |
| `GET /api/v1/accounting-periods` | List periods | Status filter |
| `POST /api/v1/accounting-periods` | Create period | Unique code/dates |
| `POST /api/v1/accounting-periods/:id/close` | Close period | Audit |
| `POST /api/v1/accounting-periods/:id/reopen` | Reopen period | Audit |

## 10. Acceptance criteria

### AC-FIN-001-001 — Create and use accounts

```gherkin
Scenario: Create a chart of accounts
  Given an active organization
  When an administrator creates Asset, Liability, Equity, Revenue and Expense accounts with unique codes
  Then the accounts are available for journal lines
```

### AC-FIN-001-002 — Duplicate code

```gherkin
Scenario: Duplicate account code
  Given code CASH exists in the organization
  When another account with code CASH is created
  Then the request is rejected
```

### AC-FIN-001-003 — Closed period

```gherkin
Scenario: Post into a closed period
  Given a period is Closed
  When a journal posting is attempted for that period
  Then the posting is rejected
```

## 11. Dependencies and related features

- S1 organization; FIN-002 journals; FIN-005/006 reports.

## 12. Non-functional considerations

- Report grouping must use account type, not role names.

## 13. Verification plan (test-first)

1. **Unit first:** account-type validation, code normalization, period overlap validation.
2. **Integration:** unique constraints, org scoping, no hard delete, period close/reopen.
3. **API:** permissions, 400/403/409 responses.
4. **E2E:** create accounts and periods → post journal → close period → posting rejected.

## 14. Implementation notes

- Seed a minimal starter chart of accounts during S7 implementation for the demo organization.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-001-1 and -2: parent account is optional and periods with posted entries may be closed. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` accounts, accounting periods, finance settings and seed chart; migration 0006; `apps/web` Chart of Accounts page.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: unique codes, period close/reopen, and org scoping.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.