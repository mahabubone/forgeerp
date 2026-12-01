# FIN-009 — Multi-currency

> **Module:** Finance / Organization  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13, §26.3

---

## 1. Summary

### User problem

All monetary values assume the organization base currency. There is no support for documents or accounts in a second currency with exact conversion.

### Desired outcome

An organization can define exchange rates and record documents in a transaction currency, storing both the transaction amount and the base-currency equivalent using exact decimals.

### Scope

**In scope**

- Exchange-rate records (from/to currency, rate, effective date).
- Transaction currency on documents (orders, invoices, bills, receipts, payments).
- Store original amount + currency and base-currency equivalent; base currency remains the ledger currency.
- Exact-decimal conversion; no floating point.

**Out of scope**

- Daily rate feeds and automatic rate updates.
- Revaluation/translation of open balances.
- Hedging and treasury.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Accountant / Administrator | Maintain rates, set transaction currency | `finance.manage` |
| Operational users | Create documents in allowed currencies | Module create permissions |

## 3. Preconditions and assumptions

- Organization base currency exists (ORG-001).
- Rates are entered manually.

### Open questions

- **OQ-1:** Which currencies are allowed? Default: any with an active rate.
- **OQ-2:** Round or truncate conversion? Default: exact decimal, round half-up to 6 dp.

## 4. User workflow

1. An administrator records an exchange rate.
2. A user creates a document and selects a transaction currency.
3. The system stores the original amount and the base-currency equivalent.
4. Reports show base-currency totals.

### Alternative and failure flows

- **Missing rate:** document creation rejected.
- **Inactive currency:** cannot be selected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-FIN-009-001 | Base ledger | The ledger MUST remain in the organization base currency. |
| BR-FIN-009-002 | Exact conversion | Conversions MUST use exact decimals. |
| BR-FIN-009-003 | Rate required | A document in a non-base currency MUST have an active rate. |
| BR-FIN-009-004 | Immutability | Posted documents MUST NOT change currency or stored equivalents. |
| BR-FIN-009-005 | Org scope | Rates and documents MUST be organization scoped. |

## 6. Acceptance criteria

- Record a rate; create an invoice in a second currency; base equivalent stored.
- Missing rate rejected.
- Reports total in base currency.

## 7. Verification plan (test-first)

- Unit: conversion + rounding.
- Integration: rate uniqueness, atomic document with equivalent, org scoping.
- API: permissions, missing-rate rejection.
- E2E: rate → foreign-currency invoice → base totals.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User approved at the gate. | User |

## 9. Completion record

- **Implemented in:** R3 — `apps/api` (exchange-rates service/controller, currency/baseTotal on invoices and bills, migration `0012_lush_starfox.sql`) and `apps/web` (Exchange Rates page, invoice currency field).
- **Tests:** 2 unit (money), 2 integration (multi-currency), 4 API (multi-currency), 1 E2E (multi-currency-workflow). Full suite 262 tests pass.
- **Verified date:** 2026-12-01