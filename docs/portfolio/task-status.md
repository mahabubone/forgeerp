# ForgeERP Portfolio Program — Task Status Board

> **Program:** Portfolio Makeover, Completion & Public Showcase (`docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md`)  
> **Updated:** 2026-12-24 · **Lead:** lead engineering agent · **Baseline commit:** `6f7ac4e686a07acbd79e049339edfe227b56438f` (`dev`)  
> **Status meanings:** Not started · In progress · Blocked · Implemented · Verified (ship plan §14).  
> **Owner approval boundary:** Phases 0–6 and the local release candidate are complete. The owner subsequently approved and provisioned the free-tier cloud deployment through CLIs; **live at `https://forgerp-demo.netlify.app` / `https://forgerp-api.onrender.com`** (2026-12-26, branch `dev`, commit `91843bc`). Phase 7 historical VPS deployment and Phase 8 public-announcement tasks remain owner-gated (plan §16); see the cloud row below.

## Phase 0 — Audit, baseline and scope lock (Gate G0)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P0-01 Repository and runtime audit | **Verified** | Lead (3 read-only specialist audits) | `docs/portfolio/audit-report.md`; executed lint, typecheck, unit/integration/API/E2E/contract/coverage/build/migrate/seed/health smoke |
| P0-02 Portfolio scope and execution alignment | **Verified** | Lead | `docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md`, `audit-report.md`, this board; bounded one-program exception in `AGENTS.md` §3.9 and `docs/sdd/sprint-plan.md` §1 |

## Phase 1 — Engineering baseline and release safety (Gate G1)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P1-01 Clean-checkout reproducibility | **Verified** | Lead | README setup includes `mailpit`, `.env.example` complete, `pnpm demo:screens` wired, `pnpm install --frozen-lockfile` / migrate / seed / build pass |
| P1-02 Documentation and claim reconciliation | **Verified** | Lead | README makeover with verified counts; reconciled `docs/sdd/testing-strategy.md`, `acceptance-walkthrough.md`, `staging-guide.md`, `spec-index.md`, `sprint-plan.md` |
| P1-03 Public exposure security audit and fixes | **Verified** | Lead | MFA enforced at login; security headers + CSP + HSTS + trusted proxy; Swagger gated; production fail-closed config; generic rate limiting; org-scoped user admin; SMTP outside DB tx; `test/api/mfa-login.api.spec.ts` (3), unit specs (`config-validation`, `security-headers`, `rate-limit`, `transport-security`, `email-provider`); `pnpm audit --prod` clean after nodemailer 11.1.0 / bullmq 6.9.1 upgrades |
| P1-04 Health, logging and operational diagnostics | **Verified** | Lead | `/api/v1/health`, `/health/live`, `/health/ready` expose version, short commit and demo mode without secrets; structured logs/request IDs retained |

## Phase 2 — Core ERP workflow completion and proof (Gate G2)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P2-01 Master-data and demo-seed audit | **Verified** | Lead | `seed-template.ts` reused for demo workspaces; open accounting period for current month; second open posted invoice (300 BDT) for Integration Lab |
| P2-02 Procurement-to-stock workflow | **Verified** | Audit / Lead | `procurement.int.spec.ts`, `procurement.api.spec.ts`, `procurement-workflow.e2e.spec.ts` |
| P2-03 Manufacturing workflow | **Verified** | Lead | Production output capitalizes issued material cost (`divideDecimal`); `manufacturing.int.spec.ts` asserts finished-goods `averageCost = 20.000000` |
| P2-04 Sales-to-finance workflow | **Verified** | Audit / Lead | `sales.int.spec.ts`, `finance.int.spec.ts`, `sales-workflow.e2e.spec.ts`, `finance-workflow.e2e.spec.ts` |
| P2-05 End-to-end demo scenario suite | **Verified** | Lead | `test/e2e/portfolio-demo-journey.e2e.spec.ts`: procure → receive → manufacture → sell → invoice → simulated payment → trial balance/dashboard/audit |

## Phase 3 — Product and UI makeover (Gate G3)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P3-01 UI/UX audit and design tokens | **Verified** | Lead | Shared tokens refined in `packages/ui/src/styles.css` (`brand`, refined primary/warning); frontend audit in `audit-report.md` |
| P3-02 Public landing and portfolio routes | **Verified** | Lead | `/`, `/features`, `/architecture`, `/demo` with real app screenshots, SVG diagrams, quality evidence and safety notice; routing keeps `/` overview for authenticated users |
| P3-03 ERP shell and module consistency | **Verified** | Lead | Demo banner/role link in `AppShell`, Integration Lab nav item, KPI links mapped to source lists, currency-aware KPI formatting, `EmailSettingsPage` synced to saved settings |
| P3-04 Dashboard and visual evidence | **Verified** | Lead | `OverviewPage` loading/error states + KPI links; 27 refreshed real screenshots via `pnpm demo:screens`; `screenshot-metadata.md` |
| P3-05 Accessibility and responsive QA | **Verified** | Lead | 48 axe checks (including 4 anonymous public routes and `/integrations`) pass; visual baseline refreshed |

## Phase 4 — Integration Simulator (Gate G4)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P4-01 Integration contract and data model spec | **Verified** | Lead | `docs/portfolio/integration-simulator-spec.md`; migration `0028` reviewed |
| P4-02 Mock payment adapter and workflow | **Verified** | Lead | `modules/integrations/*`: HMAC signatures, idempotency, row locking, existing finance services, one receipt + one balanced journal |
| P4-03 Mock SMS adapter (conditional) | **Implemented (cloud batch)** | Lead | Original P4-01 audit deferred general SMS (no existing workflow); owner-directed cloud profile adds a narrow fictitious payment-receipt SMS via ESS GotiSMS simulator, idempotent delivery log in `sms_deliveries`, masked recipients and Integration Lab view (`INTEG-002`, `cloud-providers.spec.ts`, `integrations-cloud.api.spec.ts`). No real SMS is sent. |
| P4-04 Integration Lab UI | **Verified** | Lead | `/integrations`: provider status, simulation warning, scenario controls, requests table, event inbox, guarded replay |
| P4-05 Integration failure-path tests | **Verified** | Lead | `test/api/integrations.api.spec.ts` (5), `test/integration/integrations.int.spec.ts` (2, concurrent callbacks), `e2e/portfolio-demo.spec.ts` |

## Phase 5 — Interactive demo environment (Gate G5)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P5-01 Demo entry and session provisioning | **Verified** | Lead | `POST /demo/start` isolated org + least-privilege user + seeded data + short-lived session; 10/15min IP limit; 10 active workspace cap; `test/api/demo.api.spec.ts` (6) |
| P5-02 Demo reset and expiry cleanup | **Verified** | Lead | `cleanupExpired()` + `cleanup_demo_organization(uuid)` (migrations 0031–0033), hourly worker job, non-demo org preservation test |
| P5-03 Demo role presets and scenario guide | **Verified** | Lead | 5 presets, server-enforced `POST /demo/role`, `/demo` scenario walkthrough and app banner |
| P5-04 Demo data concurrency and capacity test | **Verified** | Lead | Concurrent isolated workspaces, cap 503 test, cleanup idempotency, browser demo → payment journey |

## Phase 6 — Documentation and portfolio evidence

| Task | Status | Owner | Evidence |
|---|---|---|---|
| P6-01 README makeover | **Verified** | Lead | `README.md` with verified counts, stack, setup, demo, safety and docs map |
| P6-02 Architecture and data-flow documentation | **Verified** | Lead | `architecture.md`, `core-workflows.md`, `integrations.md`, `security-and-demo-safety.md`, `deployment.md`, `release-checklist.md`, `known-limitations.md` |
| P6-03 Screenshots and recorded walkthrough | **Implemented (screenshots) / Blocked (video publishing)** | Lead | 27 real screenshots refreshed; video recording/publication awaits owner approval of destination |

## Follow-up batch (2026-12-24, post-RC polish)

| Task | Status | Owner | Evidence |
|---|---|---|---|
| Batch 1 — Integrity/docs polish | **Verified** | Lead | Decimal-safe print page with resolved party/product names; detailed PDF invoice; historical inventory valuation replay; currency-aware statutory drafts; scheduled report summaries; credit-limit copy aligned; raw controls migrated to shared `Select`/`Textarea`/`Switch`; cross-org privacy anonymize check fixed; new tests + INTEG-001/DEMO-001 specs + ADRs 0002–0004 + `docs/portfolio/case-study.md`; full suites re-run (417 API tests + 85 web unit / 104 browser) and perf gate clean |

## Phase 7 — VPS deployment and public access (Gate G6 / G7)

| Task | Status | Owner | Evidence / dependency |
|---|---|---|---|
| Cloud free-tier deployment | **Verified live (2026-12-26)** | Lead + Owner | Live at **https://forgerp-demo.netlify.app** + **https://forgerp-api.onrender.com** using Neon, Upstash TLS Redis, ESS simulators and Brevo SMTP; `/health/ready` reports `database: ok, queue: ok`; live payment/IPN/duplicate/SMS/teardown smoke passed; details in `docs/portfolio/cloud-deployment.md` |
| P7-01 Environment and process topology | **Superseded (free-tier cloud profile)** | Owner + Lead | Historical VPS path replaced by Render + Netlify + Neon + Upstash topology (ADR 0005) |
| P7-02 Production environment validation | **Verified (Render production)** | Lead + Owner | Production env validation passed live (`DEMO_MODE=true`, HTTPS `WEB_ORIGIN`, secrets redacted, fail-fast provider config, `SWAGGER_ENABLED=false`) |
| P7-03 CI and release automation | **Verified (CI + live Render deploy)** | Lead | `.github/workflows/ci.yml` includes lint, typecheck, unit, contract, coverage, build, integration, API, E2E, perf gate (`pnpm test:perf:ci`) and browser E2E; live Render service `forgerp-api` deployed from `dev` via API (auto-deploy off) |
| P7-04 Reverse proxy and public hostname | **Verified (free-tier Netlify proxy)** | Lead + Owner | `https://forgerp-demo.netlify.app` proxies `/api/*` to `https://forgerp-api.onrender.com`; custom VPS reverse-proxy path remains historical/owner-gated |
| P7-05 Backup, restore and VPS operations | **Implemented (local restore drill verified; cloud relies on Neon)** | Owner + Lead | Local `pnpm backup:run` produced a 504 KB dump; `pnpm backup:verify` restored into `forgerp_verify` and verified 7 organizations. Cloud `BACKUP_ENABLED=false` (ephemeral Render disk); Neon backups remain provider-managed. VPS schedule/rotation remain owner-gated. |

## Phase 8 — Release candidate, launch and post-launch verification (Gate G7)

| Task | Status | Owner | Evidence / dependency |
|---|---|---|---|
| P8-01 Full release-candidate verification (local) | **Verified** | Lead | `docs/portfolio/release-checklist.md`: lint, typecheck, build, contract, coverage, 417 API tests + 85 web unit (502 total) and 104 browser tests pass; perf gate and dependency audit clean |
| Cloud free-tier deployment readiness (2026-12-24, owner-directed plan change) | **Verified live (2026-12-26)** | Lead + Owner | `render.yaml`, `netlify.toml`, `apps/web/public/_headers`, migrations 0034–0035, `INTEG-002`, ADR 0005, `docs/portfolio/cloud-deployment.md`; live at **https://forgerp-demo.netlify.app** + **https://forgerp-api.onrender.com** (`91843bc`), Neon `forgerp-demo`, Upstash TLS Redis, ESS simulators, Brevo SMTP verified; `/health/ready` `queue: ok`; live demo→hosted checkout→payment→status-v2 settlement→SMS→duplicate-IPN replay→`demo/end` passed; fixes `80b5639` (whole-taka PayStation amounts) and `1beeea2` (fresh-DB teardown). Automated: 417 API tests + 102 web unit, 107 browser E2E, contract, coverage, perf gate, audit clean |
| API wake gate + README refresh (issue #8, 2026-12-26) | **Verified** | Lead | `ApiWakeGate` probes `/api/v1/health/live` before mounting, blocks with animated non-dismissible Dialog, retries with timeout/backoff/Retry now, handles offline/visibility and closes automatically; API client signals network/502/503/504 to reopen dialog mid-session and invalidates active queries on recovery. Tests: web unit 102 (+17), browser E2E 107 (+3) incl. cold/warm/mid-session + axe; README updated with live URLs, actual topology, wake behavior, safety wording and verified counts. Deployed with live release |
| P8-02 External visitor acceptance | **Blocked** | Owner + Lead | Requires public ingress |
| P8-03 Public release and post-launch watch | **Blocked** | Owner | Explicit public release approval |
