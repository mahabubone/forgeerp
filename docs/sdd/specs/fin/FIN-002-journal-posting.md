# FIN-002 — Journal entry, posting, and reversal

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §13.4, §13.5, §13.8, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.6

---

## 1. Summary

### User problem

Financial records must preserve double-entry integrity: every posted entry balances, cannot be silently edited, and can be corrected only through a traceable reversal.

### Desired outcome

An accountant can create a draft journal, post it only when balanced and the period is open, and reverse a posted entry with a reason. Generated entries link to their source document.

### Scope

**In scope**

- Journal header: number, posting date, description, currency, source type/reference, status.
- Lines: account, debit or credit amount (one side per line), memo.
- Posting validation: balanced, period open, active accounts, positive amounts, organization match.
- Immutability of posted entries; reversal creates a linked compensating entry.
- Duplicate source-document posting prevention.

**Out of scope**

- Recurring journals, allocation templates, and approval workflows.
- Multi-currency conversion and consolidated entries.
- Statutory tax posting rules beyond basic configurable tax accounts.
- Adjustment entries other than reversals in this slice.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant | Create and post journals | `finance.post`, `finance.view` |
| Senior accountant / Administrator | Reverse posted journals | `finance.reverse` |
| Management Viewer | View posted journals | `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Chart of accounts and accounting periods from FIN-001.

### Assumptions

- One currency per organization (base currency); multi-currency is deferred.
- A reversal uses the same accounts with swapped debit/credit and the posting date of reversal.
- Source deduplication key is `(sourceType, sourceId)` within the organization.

### Open questions

- **OQ-FIN-002-1:** Can a draft journal be edited after submission? Default assumption: yes until posted.
- **OQ-FIN-002-2:** May a reversal post into a closed period? Default assumption: no; the period must be open.

## 4. User workflow

### Main flow

1. An accountant creates a draft journal with balanced debit and credit lines.
2. The system validates accounts, dates, and balance before posting.
3. Posting assigns a number, sets status Posted, and records the actor.
4. If incorrect, an authorized user reverses the entry with a reason; a linked reversing journal is posted.
5. Reports (FIN-005/006) derive from posted entries only.

### Alternative and failure flows

- **Unbalanced entry:** posting rejected.
- **Closed period:** posting rejected.
- **Duplicate source:** posting rejected or original returned.
- **Edit/delete posted entry:** rejected.
- **Reversal of a reversal:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-002-001 | Balanced posting | Total debits MUST equal total credits at posting. |
| BR-FIN-002-002 | Open period | Posting MUST validate an Open accounting period. |
| BR-FIN-002-003 | Immutability | Posted entries MUST NOT be edited or deleted. |
| BR-FIN-002-004 | Reversal | Corrections MUST use a linked reversing entry with reason. |
| BR-FIN-002-005 | Duplicate prevention | The same source document MUST NOT post twice. |
| BR-FIN-002-006 | Decimal-safe money | Amounts MUST use exact decimal arithmetic. |
| BR-FIN-002-007 | Source traceability | Generated entries MUST link to their source document. |
| BR-FIN-002-008 | Organization scope | Journals MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Post | POSTED | Balanced; open period; valid accounts |
| DRAFT | Cancel | CANCELLED | Not posted |
| POSTED | Reverse | REVERSED (original) + new POSTED reversal | Actor has `finance.reverse`; open period |
| POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Journal entries and lines; reversal link; audit records; source document reference.

### Side effects

- Posted lines feed the ledger and reports; no stock effect.

### Transaction expectations

- Posting, line validation, number assignment, and source dedupe MUST be atomic.
- Reversal and new posted entry MUST be atomic.

## 8. UI behavior

### Entry point

Finance → Journal Entries.

### Main interface

- List with status/date/source filters; detail with lines, debit/credit totals, source, and reversal link.
- Form with line editor showing running debit/credit totals.
- Post and reverse actions with confirmation.

### UI states and feedback

- Loading, empty, validation error, unbalanced warning, operation error, and success states.
- No success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/journals` | List journals | Filters; scoped |
| `POST /api/v1/journals` | Create draft | Lines valid |
| `GET /api/v1/journals/:id` | Detail | Lines and totals |
| `PATCH /api/v1/journals/:id` | Edit draft | Rejected when posted |
| `POST /api/v1/journals/:id/post` | Post journal | Balanced + period check |
| `POST /api/v1/journals/:id/reverse` | Reverse | Reason; open period |

No DELETE endpoint for posted journals.

## 10. Acceptance criteria

### AC-FIN-002-001 — Balanced posting

```gherkin
Scenario: Post a balanced journal
  Given a draft with debit 100 and credit 100 in an open period
  When an accountant posts it
  Then status is POSTED and the entry appears in the ledger
```

### AC-FIN-002-002 — Unbalanced posting

```gherkin
Scenario: Post an unbalanced journal
  Given debit 100 and credit 90
  When posting is attempted
  Then the request is rejected and no ledger lines are created
```

### AC-FIN-002-003 — Immutability and reversal

```gherkin
Scenario: Reverse a posted journal
  Given a posted journal
  When an edit request is sent it is rejected
  When a reversal with reason is posted
  Then a linked reversing entry exists and the original remains unchanged
```

### AC-FIN-002-004 — Closed period and duplicate source

```gherkin
Scenario: Block invalid postings
  Given a closed period and a source document already posted
  When posting is attempted
  Then both postings are rejected
```

## 11. Dependencies and related features

- FIN-001 accounts/periods; SALES-005 invoices/receipts; FIN-004 supplier payments; FIN-005/006 reports.

## 12. Non-functional considerations

- Money uses PostgreSQL `numeric`; audit records avoid sensitive values.

## 13. Verification plan (test-first)

1. **Unit first:** balance check, reversal amounts, period status rules.
2. **Integration:** atomic posting, org scoping, immutability, duplicate source, reversal, closed-period rejection.
3. **API:** permissions, validation, 400/403/409 responses.
4. **E2E:** create journal → post → reverse → ledger shows both entries.

## 14. Implementation notes

- Route all generated postings through the same journal service to preserve invariants.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-FIN-002-1 and -2: drafts are editable until posted and reversals require an open period. | User accepted stated defaults at the S7 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 7 — `apps/api` journal lifecycle, posting validation, reversal, and source dedupe; `apps/web` Journals page.
- **Tests:** `pnpm test:all` on 2026-12-01 — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). Manual checks: balanced posting, unbalanced/closed-period rejection, immutability, and linked reversal.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the finance workflow. Cash flow, statutory filings, multi-currency, returns, and credit notes remain deferred.