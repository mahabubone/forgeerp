# FIN-007 — Cash and bank accounts

> **Module:** Finance  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13.2, §13.6

---

## 1. Summary

Add basic cash/bank account records so payments can reference a specific account and the finance overview can show balances.

### Scope

- Cash/bank account: code, name, type (Cash/Bank), opening balance, currency, active status.
- Link customer receipts and supplier payments to a cash/bank account (already partially present via `cashAccountId`).
- Basic balance view derived from posted journals; no bank feeds.

### Out of scope

- Bank reconciliation, statements, and feeds.
- Multiple currencies per account.
- Treasury and cash-flow forecasting.

## 2. Actors and access

| Actor | Responsibility | Permission |
| ----- | -------------- | ---------- |
| Administrator / Accountant | Maintain accounts | `finance.manage` |
| Accountant / Viewer | View accounts and balances | `finance.view` |

## 3. Business rules

| ID | Rule |
| -- | ---- |
| BR-FIN-007-001 | Account codes MUST be unique within the organization. |
| BR-FIN-002-002 | Opening balance MUST create an opening journal entry. |
| BR-FIN-007-003 | Posted account records MUST NOT be hard-deleted. |
| BR-FIN-007-004 | Balances MUST derive from posted journals. |
| BR-FIN-007-005 | All accounts MUST be organization scoped. |

## 4. Acceptance criteria

- Create a Bank account with opening balance 1000; journal entry posted.
- Receipt/payment can select the account.
- Duplicate code rejected.
- Account balance reflects posted journals.

## 5. Verification plan (test-first)

1. Unit: opening balance journal lines, balance derivation.
2. Integration: unique code, atomic opening journal, org scoping.
3. API: permissions, validation.
4. E2E: create account → receive payment → balance view.

## 6. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 7. Completion record

- **Implemented in:** FIN-007 gap-closure slice
- **Tests:** gap-finance integration + gap API (opening journal, uniqueness, scoping)
- **Verified date:** 2026-12-01