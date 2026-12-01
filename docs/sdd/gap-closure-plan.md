# ForgeERP — P0 Gap Closure Plan

> **Status:** Complete — all slices verified  
> **Version:** 1.0  
> **Created:** 2026-12-01  
> **Related:** [`gap-analysis.md`](./gap-analysis.md), [`sprint-plan.md`](./sprint-plan.md), [`testing-strategy.md`](./testing-strategy.md)

---

## 1. Goal

Close the missing P0 behavior identified in `gap-analysis.md` (G-01–G-11, G-13–G-16), with branches (G-12) explicitly deferred. Work is SDD-first and test-driven at every level.

## 2. Slices

| Slice | Specs | Gaps | Outcome |
| ----- | ----- | ---- | ------- |
| GC1 | INV-006 | G-01, G-02, G-03 | Transfers, adjustments, and basic stock counts with traceable movements |
| GC2 | CONFIG-001 | G-09, G-10, G-11 | Payment terms, tax rates/codes, and document numbering configuration |
| GC3 | FIN-007 | G-13 | Cash/bank account records and payment allocation to them |
| GC4 | REP-002 | G-04, G-05, G-06, G-07, G-08, G-14 | Incoming quantity, notification triggers/unread badge, document activity panels, print-friendly views |
| GC5 | Hardening | G-15, G-16 | Execute backup/restore and expand Playwright coverage |

## 3. Order and dependencies

1. GC1 (inventory operations) — depends on S3.
2. GC2 (configuration) — independent; needed by GC4 notifications.
3. GC3 (cash/bank) — depends on S7.
4. GC4 (incoming/notifications/activity/print) — depends on GC1–GC3.
5. GC5 (hardening execution) — after GC1–GC4.

## 4. Consent

| Slice | Plan confirmed | Specs approved | Consent | Date |
| ----- | -------------- | -------------- | ------- | ---- |
| GC1–GC5 | Confirmed | Approved | Granted | 2026-12-01 | Completed and verified: 220 tests pass, backup/restore executed, Playwright expanded |

No implementation starts until this plan and the specs are approved.
## 5. Verification record (2026-12-01)

- `pnpm lint` — exit 0.
- `pnpm typecheck` — 3 packages pass.
- `pnpm test:all` — 220 tests pass (53 API unit, 65 web unit, 56 integration, 38 API, 8 E2E).
- `pnpm build` — pass.
- `pnpm --filter @forgerp/web test:e2e` — 3 Playwright tests pass.
- Backup/restore executed: `pg_dump` → `forgerp_restore` → 56 integration tests pass against the restored database.
