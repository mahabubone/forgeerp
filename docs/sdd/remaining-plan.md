# ForgeERP — Remaining Work Plan

> **Status:** In progress — R1, R2, R3 verified; R4 awaiting consent  
> **Version:** 1.0  
> **Created:** 2026-12-01  
> **Related:** [`post-p0-plan.md`](./post-p0-plan.md), [`sprint-plan.md`](./sprint-plan.md), [`testing-strategy.md`](./testing-strategy.md)

---

## 1. Goal

Plan the remaining post-P0 areas the user selected. Work is SDD-first and test-driven. Some areas are feasible now; others are gated by jurisdiction review or remain out of scope by default. No implementation starts until this plan and the specs are approved.

## 2. Slices

| Slice | Specs | Feasibility | Outcome |
| ----- | ----- | ----------- | ------- |
| R1 | DOC-001 | Feasible now | Print/PDF-friendly document output |
| R2 | — (hardening) | Feasible now | Broader Playwright coverage of core flows (done: 9 browser tests) |
| R3 | FIN-009 | Feasible, money-sensitive | Multi-currency (done: base + transaction currency, exact decimals) |
| R4 | CRM-001, HRM-001, AST-001 | Large; one slice each | CRM, HRM, fixed assets modules |
| R5 | STAT-001 | **Gated** — jurisdiction review required | Statutory filings (no compliance claim) |
| R6 | TRE-001 | **Deferred / out of scope** | Bank feeds, consolidation, advanced treasury |

## 3. Order and dependencies

1. R1 (document print/PDF) — independent, low risk.
2. R2 (browser E2E) — after R1 so print/PDF can be covered.
3. R3 (multi-currency) — touches money handling; do before new financial modules.
4. R4 (CRM/HRM/assets) — each its own spec/slice; CRM reuses BP-001.
5. R5 (statutory) — only after jurisdiction-specific research; remains gated.
6. R6 (bank feeds/consolidation/treasury) — deferred; not planned for implementation.

## 4. Out of scope / gated

- **Statutory filings (R5):** cannot be claimed compliant without jurisdiction-specific legal/tax review (`product-specs.md` §26.3). Spec is Draft/Blocked.
- **Bank feeds, consolidation, advanced treasury (R6):** out of scope by default; recorded as Deferred with rationale.

## 5. Consent

| Slice | Plan confirmed | Specs approved | Consent | Date |
| ----- | -------------- | -------------- | ------- | ---- |
| R1–R6 | Confirmed | Approved (feasible five) | Granted (R1, R2, R3) | 2026-12-01 | R1, R2, R3 (FIN-009) done; R4 needs consent; R5 blocked; R6 deferred |

No implementation starts until this plan and the specs are approved. Consent is slice-scoped.