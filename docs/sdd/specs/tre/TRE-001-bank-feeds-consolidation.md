# TRE-001 — Bank feeds, consolidation, advanced treasury (DEFERRED)

> **Module:** Treasury  
> **Status:** Deferred — out of scope by default  
> **Priority:** Post-P0 (not planned)  
> **Owner:** Product / Engineering  
> **Created:** 2026-12-01  
> **Updated:** 2026-12-01  
> **Related:** `docs/product-specs.md` §13.2, §22; [`FIN-010-bank-statement-import.md`](../fin/FIN-010-bank-statement-import.md)

---

## 1. Summary

### User problem

Automated bank feeds, multi-entity consolidation, and advanced treasury are not implemented.

### Desired outcome

None planned for the current release, except the bounded manual statement import split out to **FIN-010**. This spec records the remaining deferral and rationale.

### Scope

- **Split out (now FIN-010):** manual bank statement import (CSV/paste) feeding FIN-008 reconciliation.
- **Split out (now TRE-002):** multi-entity consolidation (lite).
- **Deferred:** external bank feeds/APIs, cash pooling, hedging/derivatives, advanced forecasting.

### Out of scope

- All deferred items for the current release.

## 2. Rationale

- External feeds and consolidation require integrations and higher complexity, explicitly out of P0 scope (`product-specs.md` §13.2).
- Manual reconciliation (FIN-008) plus manual import (FIN-010) covers the near-term need.

## 3. Re-entry criteria

- A concrete customer/regulatory requirement.
- Approved integration approach and security review.

## 4. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Manual statement import split to FIN-010; remaining items deferred. | User / Agent |

## 5. Completion record

- **Implemented in:** — (deferred; manual import tracked in FIN-010)
- **Tests:** —
- **Verified date:** —