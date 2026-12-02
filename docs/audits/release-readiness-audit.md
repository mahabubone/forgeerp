# ForgeERP — Release Readiness Audit

> **Date:** 2026-12-02  
> **Scope:** Product-demo and pilot-launch staging readiness  
> **Basis:** `docs/sdd/spec-index.md`, `docs/sdd/sprint-plan.md`, `docs/sdd/post-p0-plan.md`, `docs/sdd/remaining-plan.md`, `docs/operations/acceptance-walkthrough.md`, `README.md`, CI workflow, current test suites, and repository configuration.  
> **Note:** This is a point-in-time audit. No code was changed to produce it.

---

## 1. Scope coverage — near complete

- **51 feature specs Verified**; 1 deferred (TRE-001 bank feeds / consolidation / advanced treasury). No feature spec remains Draft or Awaiting implementation.
- Delivered modules:
  - Organization/access, catalog, business partners.
  - Inventory: stock ledger, reservations, transfers, adjustments, stock counts.
  - Procurement: requisition → PO → receipt/issue → bill, supplier returns.
  - Manufacturing: BOM, work orders, material issues/consumption, output, costing.
  - Sales: quotations, orders, reservations, deliveries, invoices, customer returns + credit notes.
  - Finance: accounts, periods, journals, receipts, payments, ledger, trial balance, P&L/BS, cash/bank, cash flow, bank reconciliation, multi-currency, consolidation.
  - Reporting/audit/notifications, settings (branches, config, units, warehouses).
  - CRM, HRM, fixed assets, statutory **draft** summaries.
- **18 migrations** applied to test and development databases (`apps/api/drizzle/`).

## 2. Verification — strong

- `pnpm test:all` — **300 tests**, all passing:
  - 69 API unit, 65 web unit, 85 integration, 64 API, 17 API-workflow E2E.
- Playwright browser suite — **9 tests** passing.
- `pnpm lint`, `pnpm typecheck`, `pnpm build` — all passing.
- CI (`.github/workflows/ci.yml`):
  - `verify` job: install, lint, typecheck, unit, build, integration, API, E2E.
  - `browser` job: build/migrate/seed API, run Playwright.
- Test coverage includes tenant isolation, exact-decimal money, stock movement ledger, posting immutability, and concurrent stock/sequence changes.

## 3. Product-demo readiness — ~95%

**Ready:**
- Seeded Northstar Furniture Works full business cycle via `pnpm db:seed`.
- README demo walkthrough (sign in, navigate modules, audit/notifications).
- Acceptance walkthrough E2E-01…E2E-12 marked Pass.
- Backup/restore procedure documented (`docs/operations/backup-restore.md`).
- Seed logins documented; Swagger UI at `/api/docs`; `pnpm dev` flow documented.

**Demo blockers:** none functional. Documentation is stale (see §4, High priority).

## 4. Pilot/staging readiness — ~70%

A working, tested application exists, but release-engineering gaps remain.

| Priority | Gap | Impact |
| -------- | --- | ------ |
| High | Documentation stale: `acceptance-walkthrough.md` still says 220 tests / 3 browser tests, "branches deferred", statutory and multi-currency "out of P0"; `README.md` says 274 tests and statutory "pending review" although draft summaries are implemented. | Misleading for reviewers and pilot users. |
| High | Bootstrap password `change-me` in `.env.example`; no forced rotation. | Unsafe for staging. |
| High | No staging/production environment or deployment guide; Docker Compose covers only PostgreSQL. | Cannot deploy repeatably. |
| Medium | No health/readiness endpoint, metrics, or structured logging. | Hard to operate and monitor. |
| Medium | No rate limiting, account lockout, 2FA, or password reset. | Pilot security hardening. |
| Medium | Browser E2E is shallow (page loads, print); deeper multi-step UI flows covered only by in-process API E2E. | UI regression risk. |
| Medium | Swagger description still reads "Sprint 1 foundation". | Stale API documentation. |
| Low | Backups are manual only; no retention/restore automation. | Operations maturity. |
| Low | No changelog/release notes; package version remains `0.1.0`. | Release traceability. |

## 5. Known product limitations (accepted, not defects)

- Statutory filings are **draft summaries only**: placeholder reviewer, no approval or submission endpoint, and no statutory compliance claim.
- Treasury (external bank feeds, cash pooling, advanced treasury) is deferred.
- Foreign-currency receipts and payments must be unallocated; second-currency allocations are rejected to keep allocation math correct.
- Document printing uses browser print CSS; server-side PDF generation is deferred.
- Branch scoping uses one branch per membership; no separate legal-entity sub-ledgers.

## 6. Recommendation

- **For a product demo:** refresh the stale acceptance walkthrough and README status, then the release is demo-ready.
- **For pilot staging:** additionally replace bootstrap credentials, add a staging deployment/environment guide, and add a health/readiness endpoint; then decide on rate limiting, 2FA, and monitoring.

No implementation work was performed as part of this audit.
