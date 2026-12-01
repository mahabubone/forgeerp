# ForgeERP — P0 Hardening Plan

> **Document:** Post-implementation hardening slice  
> **Status:** Complete — hardening checks passed  
> **Version:** 1.0  
> **Created:** 2026-12-01  
> **Related:** [`sprint-plan.md`](./sprint-plan.md), [`testing-strategy.md`](./testing-strategy.md), [`../product-specs.md`](../product-specs.md) §22–§23, §29

---

## 1. Goal

Prove the completed P0 release is dependable before adding new scope. This slice adds browser-level E2E, lint/CI, backup/restore verification, and a documented acceptance walkthrough. It does **not** change product behavior or business rules.

## 2. Work items

| ID | Work item | Deliverable | Acceptance |
| -- | --------- | ----------- | ---------- |
| H1 | Browser E2E | Playwright smoke suite | Pass — login, notifications, stock overview (3 tests) |
| H2 | Lint and static checks | ESLint flat config and root `lint` script | Pass — `pnpm lint` exit 0 |
| H3 | CI | `.github/workflows/ci.yml` | Added — verify job plus browser job |
| H4 | Backup and restore | `docs/operations/backup-restore.md` | Executed — restored DB passed 56 integration tests |
| H5 | Acceptance walkthrough | `docs/operations/acceptance-walkthrough.md` | Pass — all E2E-01…E2E-12 |
| H6 | Demo documentation | README walkthrough and operations docs | Added |

## 3. Out of scope

- New product features or P1 modules.
- Changes to business rules, schemas, or API contracts.
- Performance optimization beyond blocking defects found during hardening.
- Production deployment and orchestration.

## 4. Order of work

1. H2 lint/static checks and fix blocking issues.
3. H1 browser E2E against the local API/web.
4. H3 CI wiring.
5. H4 backup/restore verification.
6. H5 acceptance walkthrough.
7. H6 demo documentation.

## 5. Consent record

| Slice | Plan confirmed | Consent to implement | Date | Notes |
| ----- | -------------- | -------------------- | ---- | ----- |
| H-P0 | Confirmed | Granted | 2026-12-01 | Completed: lint, Playwright smoke, CI, backup docs, acceptance walkthrough, demo docs |
## 6. Verification record (2026-12-01)

- `pnpm lint` — exit 0.
- `pnpm --filter @forgerp/web test:e2e` — 3 Playwright tests passed against the seeded demo.
- `pnpm test:all` — 192 tests passed before hardening; no product behavior changed.
- CI workflow added with PostgreSQL service and browser job.
- Backup/restore and acceptance walkthrough documented.
