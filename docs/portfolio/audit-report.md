# ForgeERP — Phase 0 Repository & Runtime Audit Report

> **Task:** P0-01 (read-only audit)  
> **Audit date:** 2026-12-24  
> **Commit:** `6f7ac4e686a07acbd79e049339edfe227b56438f` (`dev`, clean tree except untracked `docs/kickoff_prompt.md` and `docs/ship_plan.md`)  
> **Environment:** Node v24.16.0, pnpm 12.23.0, Docker Engine (local `postgres:16-alpine`, `redis:7-alpine`), Ubuntu 24.04  
> **Method:** Source inspection of `apps/`, `packages/`, `scripts/`, `.github/`, `docs/` plus executed lint, typecheck, unit, integration, API, API-workflow E2E, Playwright browser E2E, contract check, coverage, build, migration, seed and live API smoke. No source file was changed by the auditor.

---

## 1. Verified runtime and test baseline

All commands were executed on this checkout with local Docker PostgreSQL/Redis running.

| Command | Result |
|---|---|
| `pnpm lint` | Pass (no errors) |
| `pnpm typecheck` | Pass (3/3 packages; turbo cache hit) |
| `pnpm test:unit` | Pass: API 37 files / **115** tests; Web 14 files / **81** tests = **196** |
| `pnpm test:integration` | Pass: 36 files / **129** tests |
| `pnpm test:api` | Pass: 27 files / **98** tests |
| `pnpm test:e2e` (API workflow E2E) | Pass: 15 files / **18** tests |
| **`pnpm test:all`** (API levels) | **360 tests** (115 + 129 + 98 + 18) |
| `pnpm --filter @forgerp/web test:e2e` (Playwright/Chrome) | Pass: **94** generated tests across 13 spec files |
| `pnpm test:contract` | Pass: 31 web types match Drizzle tables |
| `pnpm test:coverage` | Pass: API unit thresholds; Web 83.44% lines / 79.18% branches / 91.01% funcs |
| `pnpm build` | Pass (3/3 packages; turbo cache hit) |
| `pnpm db:migrate` | Pass: 28 migrations (`0000`–`0027`) applied |
| `pnpm db:seed` | Pass: "Northstar Furniture Works" seeded |
| Live API smoke (`GET /api/v1/health`) | `{"status":"ok","database":"ok","uptimeSeconds":4,...}` |
| Swagger (`GET /api/docs`) | 200 OK, public, unauthenticated |

**Grand total confirmed passing: 360 API-level + 94 browser = 454 tests** (115 API unit + 81 web unit + 129 + 98 + 18 + 94 = **535 executed tests**).

**Portfolio release-candidate delta (2026-12-24, after program + follow-up + cloud-readiness batch):** API unit 141, web unit 85, integration 137, API 120, API-workflow E2E 19 (`pnpm test:all` = 417; 502 including web unit) and Playwright browser E2E 104. `pnpm audit --prod` initially reported 5 high (nodemailer) + 18 moderate + 1 low advisories; after upgrading `nodemailer` 6.10.1 → 11.1.0, `bullmq` 5.81.6 → 6.9.1 and `@types/nodemailer` → 8.0.2, `pnpm audit --prod` reports **no known vulnerabilities** and the full suite was re-run successfully (worker startup smoke also passes). Local backup/restore drill: `pnpm backup:run` wrote `backups/forgerp-2026-12-23T20-36-44-236Z.dump` (504 KB) and `pnpm backup:verify` restored 7 organizations into `forgerp_verify`. Follow-up batch fixed print/PDF monetary correctness and name resolution, historical inventory valuation replay, remaining raw form controls, credit-limit copy, scheduled report summaries, cross-org privacy service check (newly found and fixed during regression tests), per-IP demo caps, immediate demo teardown, explicit MFA error code and added regression tests + SDD specs/ADRs/case study. Playwright expands 2 static `test()` calls via loops into 44 accessibility and 13 list-failure cases; this is why static counts (41 across 14 spec files) differ from runtime counts (104 current; 94 at baseline).

**API wake gate delta (2026-12-26, issue #8):** web unit tests 102 (+17) and Playwright browser E2E 107 (+3: cold-start modal, warm path and mid-session recovery with axe scan); Web coverage 87% lines / 80.17% branches / 92.78% functions; API suites unchanged (141 unit, 137 integration, 120 API, 19 API-workflow E2E; `pnpm test:all` 417). Live free-tier deployment and wake-gate smoke recorded in `cloud-deployment.md`.

**Baseline discrepancy (P1-02):** README claims `pnpm test:all` = 393 tests and Playwright = 91 (line 83), while line 48 claims 88 browser tests with a breakdown summing to 88. Actual executed values are 360 for `pnpm test:all` (441 including web unit tests) and 94 browser tests. Several docs repeat the stale 393/91 numbers.

---

## 2. Architecture baseline as actually implemented

- **Workspace:** pnpm 12.23.0 + Turborepo 2.11.13; `apps/api` (NestJS 11, Drizzle 0.45.4, pg 8.23.1), `apps/web` (React 19.3.1, Vite 7.3.8, TanStack Router/Query/Form, Tailwind 3.4.19), `packages/ui` (customized shadcn-style components using CVA/clsx/tailwind-merge, no Radix primitives).
- **Database:** one PostgreSQL database, **90 `pgTable` definitions**, 28 reviewed SQL migrations, `numeric(18, 6)` for money/quantities, append-only `audit_logs` enforced by DB triggers (migration 0023), unique constraints for document sequences, reservations and `(organization_id, source_type, source_id)` journals.
- **Request flow:** `HTTP Controller → Service → Drizzle`, global `/api/v1` prefix; `AuthGuard` + `PermissionGuard` + `@RequirePermission`; organization resolved from session (`requireOrganizationId`), never from client input.
- **Background work:** separate `pnpm worker` process using BullMQ/ioredis on `REDIS_URL` with 4 cron schedulers (`session-cleanup`, `report-schedule-run`, `backup-run`, `backup-verify-run`). Redis is not used inside the API process except the readiness check. Approved by ADR 0001.
- **Email:** Nodemailer with env-based `local` (Mailpit) / `smtp` provider, 4 templates, `email_settings`/`email_deliveries` tables.
- **No microservices, Kubernetes, second ORM, CQRS, event bus or separate marketing app** exist.

---

## 3. Route and module inventory

- **API:** 23 feature modules + `DatabaseModule`. Controllers cover auth/MFA/password/email verification, organizations/access/roles/branches/config, catalog/partners, inventory (9 controllers), procurement (6), manufacturing (3), sales (5), finance (12), reporting (5), health, email, CRM, HRM, assets, consolidation, statutory drafts, attachments, PDF documents and privacy.
- **Web:** TanStack Router with **53 `createRoute` calls** — 4 public auth routes (`/login`, `/forgot-password`, `/reset-password`, `/verify-email`), 1 `_authenticated` layout (`RequireAuth` + `AppShell`) and **48 authenticated routes**, all backed by real API calls. `NAV_GROUPS` has 15 groups / 45 items. No stub "coming soon" pages, dead `href="#"`, or no-op `onClick` handlers were found.
- **Public landing/architecture/features/demo pages:** **missing** (Phase 3 deliverable).
- **Integration Lab / payment simulator:** **missing** (Phase 4 deliverable).

---

## 4. Feature status matrix

| Capability | Status | Evidence |
|---|---|---|
| Org/access, RBAC (47 permissions, 10 starter roles), session/membership switching | Verified | `common/guards.ts`, `access/*`, `tenancy.int.spec.ts`, `security.api.spec.ts` |
| Password lifecycle, login throttle/lockout, CSRF, MFA enrollment & verification API | Partially working | MFA enroll/verify API verified; **`MfaService.verifySignIn` is never called at login** (release blocker P1-03) |
| Catalog, units/conversions, partners | Verified | `catalog.int.spec.ts`, `partners.int.spec.ts`, `api/*` |
| Inventory: balances, movements, reservations, transfers, adjustments, stock counts | Verified | `inventory.int.spec.ts`, `gap-inventory.int.spec.ts`, `inventory-math.spec.ts` |
| Procurement: requisitions, POs, GRNs, goods issues, supplier bills/returns | Verified | `procurement.int.spec.ts`, `procurement.api.spec.ts`, `procurement-workflow.e2e.spec.ts` |
| Manufacturing: BOMs, work orders, material issues, consumption, outputs, costing | Partially working | Workflow verified; **production output receipt has no `unitCost`, so finished-goods weighted-average cost is understated** (P2-03) |
| Sales: quotations, orders, reservations, deliveries, returns, credit notes | Verified | `sales.int.spec.ts`, `returns.int.spec.ts`, `sales-workflow.e2e.spec.ts` |
| Finance: accounts, periods, journals, invoices, receipts, supplier payments, FX, reports, cash flow, reconciliations | Verified | `finance.int.spec.ts`, `finance.api.spec.ts`, `finance-workflow.e2e.spec.ts`, `multi-currency.int.spec.ts` |
| Reporting, dashboard KPIs, audit log, notifications, scheduled reports, CSV/PDF | Partially working | Core verified; dashboard KPI links point to `/finance/reports` only and include 2 dead API links; scheduled report emails send report *name* as digest count; PDF invoice shows UUIDs without line items |
| CRM/HRM/fixed assets/consolidation/statutory drafts | Verified (limited by explicit disclaimers) | `r4-modules.int.spec.ts`, `consolidation.int.spec.ts`, `statutory.int.spec.ts`; draft-only statutory, no payroll, no eliminations |
| Email delivery | Partially working | Verified env transport; **saved per-org `email_settings` host/port/secure are ignored by `send`**; web `EmailSettingsPage` can overwrite real settings with hardcoded localhost defaults |
| Uploads, backups, health, structured logs, request IDs | Verified | `attachments.api.spec.ts`, `backup.service.spec.ts`, `health.api.spec.ts`, `observability.api.spec.ts`; **no security headers in `src/`** |
| Public showcase, Integration Lab, isolated demo sessions | Missing | Phase 3–5 |

---

## 5. Core journey traces

| Journey | UI routes | API endpoints | Services / tables | Automated proof |
|---|---|---|---|---|
| **A. Procure & receive** | `/procurement/purchase-orders`, `/goods-receipts`, `/inventory/stock`, `/inventory/movements` | `POST /purchase-orders`, `/:id/submit`, `/:id/approve`, `/goods-receipts`, `/goods-receipts/:id/post`, `GET /stock`, `/stock-movements` | `GoodsReceiptsService.post` locks receipt + PO lines, calls `StockService.applyInboundTx` (`purchase_receipt`), updates `stock_balances`, inserts `stock_movements` + `audit_logs` | `procurement.int.spec.ts`, `procurement.api.spec.ts`, `procurement-workflow.e2e.spec.ts`, `business-cycle.spec.ts` |
| **B. Manufacture** | `/manufacturing/boms`, `/work-orders`, `/material-issues`, `/outputs` | `POST /boms/:id/activate`, `/work-orders`, `/:id/{release,start}`, `/:id/material-issues`, `/:id/consumption`, `/:id/outputs`, `/:id/cost` | `WorkOrdersService` expands `bom_components` → `work_order_requirements`; `MaterialIssuesService.issue` → `StockService.applyOutboundTx` (`production_issue`); `ProductionOutputsService.record` → `applyInboundTx` (`production_receipt`) | `manufacturing.int.spec.ts`, `manufacturing.api.spec.ts`, `manufacturing-workflow.e2e.spec.ts` |
| **C. Sell & collect** | `/sales/orders`, `/deliveries`, `/finance/documents`, `/finance/reports` | `POST /sales-orders/:id/confirm`, `/deliveries/:id/post`, `/sales-invoices`, `/:id/post`, `/customer-receipts`, `/:id/post`, `GET /receivables` | `SalesOrdersService.confirm` reserves with idempotency `sales_order:<id>:<lineId>`; `DeliveriesService.post` consumes reservation + `sales_issue`; `InvoicesService.post` + `ReceiptsService.post` create balanced journals via `JournalsService` | `sales.int.spec.ts`, `finance.int.spec.ts`, `sales-workflow.e2e.spec.ts`, `finance-workflow.e2e.spec.ts` |
| **D. Inspect result** | `/inventory/movements`, `/audit`, `/finance/documents`, `/finance/reports`, `/` | `GET /stock-movements`, `/audit`, `/receivables`, `/reports/trial-balance`, `/reports/general-ledger`, `/dashboard/overview` | `FinanceReportsService` computes from posted `journal_lines`; `DashboardService` aggregates scoped DB rows with exact decimal helpers | `reporting.int.spec.ts`, `reporting.api.spec.ts`, `reporting-workflow.e2e.spec.ts` |

Seed narrative (`apps/api/src/db/seed.ts`): Northstar Furniture Works (BDT, Asia/Dhaka), 2 warehouses (`RAW`, `FG`), 3 products (`DEMO-BOARD`, `DEMO-SCREW`, `DEMO-DESK`), active BOM, WO for 5 desks, PO for 20 boards + posted GRN, SO for 3 desks + delivery + posted invoice 450 BDT + posted receipt 450 BDT, opening equity journal, sample CRM/HRM/asset/FX records. Account period seeded is **2026-11 only**; posting a journal dated in December 2026 fails until an open period exists.

---

## 6. Security and public-exposure findings

| ID | Severity | Finding | Resolution task |
|---|---|---|---|
| S-01 | High | **MFA is not enforced at login**: `MfaService.verifySignIn` is unused; enrolled users can sign in with password alone. | P1-03 |
| S-02 | High | **Security headers absent from `src/`**: no CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Powered-By` removal or `trust proxy`; stale `dist/` files from a different build contain a middleware that is not in source. | P1-03 / P1-04 |
| S-03 | High | **Swagger unconditionally public** at `/api/docs`, exposing all authenticated endpoints anonymously. | P1-03 / P7-02 |
| S-04 | High | **Rate limiting covers login only**; no general/demo/simulator/mutation throttling or session cap for public exposure. | P1-03 / P5-01 |
| S-05 | High | **No isolated public demo session or role presets**; documented seed credentials use `change-me` and cannot be exposed publicly. | P5-01 |
| S-06 | Medium | `MembersService.deactivateUser` deactivates the *global* user and revokes all sessions; `PasswordService.adminReset` does not verify target membership in the active org. | P1-03 |
| S-07 | Medium | `hashIp` uses a 32-bit rolling hash with fixed salt and raw `request.ip` without trusted-proxy configuration. | P1-03 |
| S-08 | Medium | `MembersService.inviteNew` performs an SMTP network call inside an open DB transaction. | P1-03 |
| S-09 | Medium | Config validation allows `NODE_ENV=production` without explicit `WEB_ORIGIN`, demo-provider enforcement, or strong secret checks beyond bootstrap password. | P1-03 / P7-02 |
| S-10 | Low | `PrivacyService` throws raw `Error` → 500 for missing confirmation/user instead of 400/404. | P1-03 |

Positive controls verified: httpOnly/SameSite/secure-in-production session cookies, scrypt password hashing, double-submit CSRF, tenant scoping from session membership, login throttle + account lockout, `FOR UPDATE` stock locking, append-only audit triggers, balanced/decimal-safe journals, log redaction, request IDs, upload MIME/size checks.

---

## 7. Documentation discrepancies

1. **README test counts:** 393 vs 88 vs 91 vs actual 360 (`test:all`) / 441 (incl. web unit) / 94 browser. `docs/operations/acceptance-walkthrough.md` and `docs/sdd/testing-strategy.md` repeat 393/91; `staging-guide.md` says 329; audits say 300/9. All need reconciliation or explicit point-in-time dating.
2. **README setup** starts `postgres redis` but omits `mailpit`, required by `.env.example` (`EMAIL_PROVIDER=local`, `MAIL_HOST=localhost:1025`).
3. **`pnpm demo:screens`** is documented in `docs/demo/README.md` and `docs/demo/screens.md` and referenced by `apps/web/scripts/capture-demo-screens.ts`, but no `package.json` defines the script.
4. **Spec index:** `FIN-010` and `CONFIG-001` are Verified but missing from `docs/sdd/spec-index.md`; 3 headings still say "awaiting confirmation"; `sprint-plan.md` says ORG-002 deferred and "All other rows remain Awaiting" despite all 8 rows approved.
5. **Operational-readiness plan** body still says "All specs are drafted; no implementation is authorized" although O1–O14 are Verified; README "Next work" points to gaps audit G-01…G-15 that are already closed.
6. **GitHub topics** reportedly include `tanstack-start` while the approved frontend is React + Vite SPA (to be corrected by the owner or via repo settings; agents cannot change GitHub topics without credentials).
7. **No production deployment docs or workflow** exist; `staging-guide.md` and `backup-restore.md` explicitly exclude production.
8. **Video showcase tracker** has all 11 episodes unstarted; `video-showcase-proposal.md` claims "multi-tenant SaaS" positioning not backed by a deployed environment.

---

## 8. Prioritized blockers and scope classification

**Release blockers (fix within this program):**
- B1 (S-01): enforce MFA at login when enrolled.
- B2 (S-02/S-03/S-09): security headers, trusted proxy, Swagger exposure policy, production config validation.
- B3 (S-04/S-05 + Phase 4/5): safe isolated demo sessions, rate limits, Integration Lab with mock-only payment callbacks and idempotent settlement.
- B4 (P1-01/P1-02): reproducible setup (mailpit, `demo:screens`), truthful README/test-count reconciliation.
- B5 (S-06/S-08/S-10): org-scoped user administration and SMTP-outside-transaction.
- B6 (Phase 3): public landing/showcase routes, accurate KPI links, working demo entry.
- B7 (P2-03): production output cost propagation into finished-goods valuation.

**Portfolio improvements:** design tokens/brand polish, `EmptyState` consistency, currency-aware KPI formatting, PDF invoice detail, dashboard links, debounced/URL filter state.

**Out of scope:** SMS simulator (no existing SMS workflow or notification provider in source — defer per §5.4/§4 P4-01), real payment/SMS/email providers, microservices/Kubernetes, new ERP modules, AI features, statutory compliance claims, VPS/ingest activation without owner inputs.

---

## 9. Owner-only inputs still required (ship plan §16)

Exact NetBird/reverse-proxy hostname and forwarding target; VPS OS/resources; existing proxy software and ownership; whether PostgreSQL/Redis pre-exist on the VPS; deployment user and private connectivity; GitHub Actions secret mechanism; backup destination/retention; public release and demo activation approval. **No agent may access or mutate the VPS, activate DNS/public ingress, use production secrets or publish a release without these and explicit approval.**
