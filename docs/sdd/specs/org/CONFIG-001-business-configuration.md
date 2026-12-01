# CONFIG-001 — Business configuration

> **Module:** Settings  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §7.3, §19, §20

---

## 1. Summary

Complete the P0 business configuration gaps: payment terms, basic tax rates/codes, and document numbering. Branches remain deferred.

### Scope

- Payment terms: code, name, description, active status.
- Tax rates/codes: code, name, rate (decimal), active status.
- Document numbering: per document type prefix, next sequence, reset policy; concurrency-safe allocation.
- Organization-scoped configuration with audit entries.

### Out of scope

- Branches and legal entities (deferred).
- Statutory tax filing and country-specific compliance.
- Multi-currency and exchange rates.

## 2. Actors and access

| Actor | Responsibility | Permission |
| ----- | -------------- | ---------- |
| Administrator | Maintain configuration | `org.manage` |
| Operational users | View configuration | `org.view` |

## 3. Business rules

| ID | Rule |
| -- | ---- |
| BR-CONFIG-001-001 | Payment-term and tax codes MUST be unique within the organization. |
| BR-CONFIG-001-002 | Tax rates MUST be exact decimals. |
| BR-CONFIG-001-003 | Document numbers MUST be unique and concurrency-safe. |
| BR-CONFIG-001-004 | Configuration changes MUST NOT rewrite posted documents. |
| BR-CONFIG-001-005 | All configuration MUST be organization scoped. |

## 4. Acceptance criteria

- Create payment term NET30 and tax code VAT15.
- Duplicate code rejected.
- Configure SO prefix/sequence; two concurrent orders receive unique numbers.
- Inactive terms/taxes cannot be selected on new documents.

## 5. Verification plan (test-first)

1. Unit: code normalization, decimal rate validation, number formatting.
2. Integration: unique constraints, concurrency-safe sequence allocation, org scoping.
3. API: permissions, 400/403/409.
4. E2E: configure terms/tax/numbering → create order using them.

## 6. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| — | None yet. | — |

## 7. Completion record

- **Implemented in:** CONFIG-001 gap-closure slice
- **Tests:** gap-config integration + gap API (payment terms, tax rates, numbering)
- **Verified date:** 2026-12-01