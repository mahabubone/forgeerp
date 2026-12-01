# ForgeERP — Post-P0 Plan

> **Status:** In progress — P1 and P2 verified; P3 awaiting consent  
> **Version:** 1.0  
> **Created:** 2026-12-01  
> **Related:** [`gap-analysis.md`](./gap-analysis.md), [`gap-closure-plan.md`](./gap-closure-plan.md), [`sprint-plan.md`](./sprint-plan.md), [`testing-strategy.md`](./testing-strategy.md)

---

## 1. Goal

Extend ForgeERP beyond the verified P0 + gap-closure release with three user-selected areas: branches, returns/credit notes, and finance depth. Work is SDD-first and test-driven at every level. Statutory filing automation remains out of scope.

## 2. Slices

| Slice | Specs | Outcome |
| ----- | ----- | ------- |
| P1 | ORG-002 | Branches and branch scoping (G-12) |
| P2 | SALES-006, PROC-005 | Customer returns + credit notes; supplier returns |
| P3 | FIN-008 | Cash-flow statement and manual bank reconciliation |

## 3. Order and dependencies

1. **P1 (branches)** — foundational; later slices may carry an optional branch reference.
2. **P2 (returns)** — depends on S3/S4/S6/S7 (deliveries, receipts, invoices, journals).
3. **P3 (finance depth)** — depends on FIN-002/003/004/006/007.

Each slice is implemented only after its specs are approved and consent is recorded. Consent for one slice does not authorize the next.

## 4. Out of scope

- Statutory tax filing, payroll, and jurisdiction-specific compliance (require separate research per `product-specs.md` §26.3).
- Bank feeds, consolidation, advanced treasury.
- Multi-currency, CRM/HRM/assets.

## 5. Consent

| Slice | Plan confirmed | Specs approved | Consent | Date |
| ----- | -------------- | -------------- | ------- | ---- |
| P1–P3 | Confirmed | Approved | Granted (P1, P2) | 2026-12-01 | P1 (ORG-002) and P2 (SALES-006, PROC-005) implemented and Verified; P3 consent still required |

No implementation starts until this plan and the specs are approved.