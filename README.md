# ForgeERP

**Manufacturing & Business Operations Platform** — a full-stack ERP portfolio project connecting procurement, inventory, production, sales and finance in one practical modular monolith.

The interactive demo uses **Northstar Furniture Works**, a fictional Bangladeshi furniture manufacturer (BDT · Asia/Dhaka). Every visitor gets an isolated, time-limited demo workspace with fictional data and simulated external integrations.

> **Portfolio/demo release:** This is a portfolio engineering showcase, **not** a commercial ERP product and **not** certified, legally compliant or production-ready for paying customers. No real money, real messages, real payment credentials or real customer data are used in the public demo.

![ForgeERP public landing page](./docs/demo/screenshots/27-public-landing.png)

## What you can do in the demo

1. Visit `/` for the public product overview, or `/features`, `/architecture` and `/demo`.
2. Start an isolated demo session at `/demo` (no account, no shared password).
3. Follow the connected business narrative:
   **Purchase raw materials → receive stock → plan production → consume materials → receive finished goods → sell and deliver → invoice → simulated payment → inspect reports and audit history**.
4. Open the **Integration Lab** (`/integrations`) to trigger and inspect simulated payment scenarios (success, pending, failure, timeout, duplicate callback, invalid signature).
5. Switch between least-privilege role presets: Executive / Viewer, Warehouse, Production, Sales and Demo Administrator.

![Business overview](./docs/demo/screenshots/02-overview.png)

## Architecture

```text
Browser ──HTTPS──> Reverse proxy ──> React + Vite SPA (TanStack Router / Query / Table / Form)
                              └──/api──> NestJS REST API (/api/v1)
                                           ├─ Controller → Feature service → Drizzle ORM
                                           ├─ AuthGuard · RBAC · CSRF · Rate limits · Request IDs
                                           └─ PostgreSQL (one database, tenant scoped)
                                       Redis + BullMQ worker (private: cleanup, reports, backups)
```

- **One modular NestJS backend, one React SPA, one PostgreSQL database, one shared shadcn-style UI package** (`packages/ui`).
- **ERP integrity:** `numeric(18, 6)` money/quantities with scaled BigInt math, explicit currency, transactional `FOR UPDATE` stock locking, traceable `stock_movements`, immutable balanced double-entry journals with documented reversals, explicit document states, idempotency keys/unique constraints and append-only `audit_logs` enforced by database triggers.
- **Security:** session cookies (httpOnly, SameSite, secure in production), scrypt password hashing, double-submit CSRF, MFA enforcement at login, login throttle + account lockout, security headers, tenant scoping derived from the session and server-enforced RBAC.
- **Demo safety:** no public self-registration, active-session cap, per-IP throttling, 60-minute expiry, orphan-free tenant cleanup, and fail-closed production config requiring `DEMO_MODE=true`, an explicit https `WEB_ORIGIN` and a strong `WEBHOOK_SIGNING_SECRET`.

Detailed diagrams and data-flow notes: [`docs/portfolio/architecture.md`](./docs/portfolio/architecture.md), [`docs/portfolio/core-workflows.md`](./docs/portfolio/core-workflows.md).

## Free-tier cloud deployment profile

The public showcase is prepared for an all-free-tier cloud path:

- **Web:** Netlify static build + `/api/*` proxy to Render (`netlify.toml`, `_headers`)
- **API + embedded BullMQ worker:** Render free Web Service (`render.yaml`), migrations run at start
- **Database:** Neon free PostgreSQL (`sslmode=require`), migrate only — no shared seed accounts in public cloud
- **Queue:** external free Redis over TLS (`rediss://`) with embedded worker (`WORKER_EMBEDDED=true`)
- **Integration simulators:** ESS PayStation hosted checkout + GotiSMS receipt SMS (`https://ess.mrmeaow.workers.dev`) with status-v2 verification, callback tokens, idempotency and SMS delivery log
- **SMTP:** Brevo relay `smtp-relay.brevo.com:587` with login `ca8cbf001@smtp-brevo.com` and password supplied only via deployment secret env; demo/invalid recipients stay simulated

Full owner setup, secret checklist and post-deploy smoke steps: [`docs/portfolio/cloud-deployment.md`](./docs/portfolio/cloud-deployment.md).

## Technology stack (verified in source)

| Area | Stack |
|---|---|
| Backend | NestJS 11 · TypeScript · REST `/api/v1` · Swagger |
| Frontend | React 19 · Vite 7 · TanStack Router / Query / Table / Form |
| UI | Tailwind CSS 3 · Customized shadcn-style tokens and primitives in `packages/ui` |
| Database | PostgreSQL 16 local / Neon 17 cloud · Drizzle ORM · 36 reviewed SQL migrations |
| Jobs & Mail | Redis/Upstash TLS + BullMQ worker (standalone or embedded) · Nodemailer (Mailpit local, simulated demo, Brevo SMTP cloud) |
| Tooling & Tests | pnpm 12 · Turborepo · TypeScript · Vitest · Playwright |

## Local development

Prerequisites: Node.js 24+, pnpm 12+, Docker (for local PostgreSQL, Redis and Mailpit only).

```bash
cp .env.example .env
docker compose up -d postgres redis mailpit
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- Web: `http://localhost:5173` (proxies `/api` to the API; `/` shows the public landing page, signed-in users see the ERP overview)
- API: `http://localhost:3000/api/v1` (Swagger in development: `http://localhost:3000/api/docs`; disabled by default in production)
- Worker: `pnpm worker` (BullMQ background jobs; requires Redis)
- **Local-only seed logins** (password from `.env`, default `change-me` — never use these on a public deployment): `admin@forgerp.local`, `warehouse@forgerp.local`, `viewer@forgerp.local`
- Refresh the 27 demo screenshots from the running app with `pnpm demo:screens`.

`pnpm db:generate` creates a migration after a schema change; review the generated SQL before applying it. Tests use a dedicated `forgerp_test` database prepared automatically by `pnpm test:db:prepare` — never point tests at the development or demo database.

## Tests and verification

```bash
pnpm lint             # ESLint across the workspace
pnpm typecheck        # TypeScript across all packages
pnpm test:unit        # API unit + web unit (no database)
pnpm test:integration # Drizzle/PostgreSQL constraints, transactions, tenant isolation
pnpm test:api         # In-process REST API validation, authorization, response shapes
pnpm test:e2e         # API workflow E2E (procure → manufacture → sell → simulated payment → reports)
pnpm test:all         # All API-level suites in order
pnpm test:coverage    # Unit coverage with thresholds
pnpm test:contract    # API (Drizzle) ↔ web type drift check
pnpm --filter @forgerp/web test:e2e  # Playwright browser E2E (requires API on :3000)
pnpm build            # Production build
```

**Verified results (2026-12-24, baseline commit `6f7ac4e686a0` plus portfolio program changes):**

| Command | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:contract` | Pass |
| `pnpm test:unit` | 141 API unit + 85 web unit = **226** |
| `pnpm test:integration` | **137** |
| `pnpm test:api` | **120** |
| `pnpm test:e2e` (API workflows) | **19** |
| `pnpm test:all` | **417** (502 including web unit tests) |
| `pnpm test:coverage` | Pass: API 18.62% lines / 63.02% branches; Web 85.11% lines / 79.53% branches / 91.2% functions |
| `pnpm --filter @forgerp/web test:e2e` | **104** browser tests (including 48 accessibility checks, isolated demo → simulated payment, and Integration Lab failure/pending/read-only role scenarios) |
| `pnpm test:perf:ci` | Pass: p95 list 10.7 ms, create 13.7 ms, dashboard 21.8 ms |
| `pnpm audit --prod` | No known vulnerabilities |

Exact commands, feature matrix, workflow traces and security findings are recorded in [`docs/portfolio/audit-report.md`](./docs/portfolio/audit-report.md).

## Documentation map

- [`docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md`](./docs/portfolio/MAKEOVER-AND-SHIP-PLAN.md) — portfolio program plan and gates
- [`docs/portfolio/audit-report.md`](./docs/portfolio/audit-report.md) — Phase 0 source and runtime audit
- [`docs/portfolio/task-status.md`](./docs/portfolio/task-status.md) — task board and evidence
- [`docs/portfolio/integration-simulator-spec.md`](./docs/portfolio/integration-simulator-spec.md) — mock payment contract, state machine and tests
- [`docs/portfolio/cloud-deployment.md`](./docs/portfolio/cloud-deployment.md) — free-tier Render/Neon/Netlify/ESS/Brevo deployment runbook and smoke checklist
- [`docs/architecture/adr/0005-free-tier-cloud-topology.md`](./docs/architecture/adr/0005-free-tier-cloud-topology.md) — cloud free-tier topology decision
- [`docs/portfolio/architecture.md`](./docs/portfolio/architecture.md) · [`core-workflows.md`](./docs/portfolio/core-workflows.md) · [`integrations.md`](./docs/portfolio/integrations.md) · [`security-and-demo-safety.md`](./docs/portfolio/security-and-demo-safety.md) · [`deployment.md`](./docs/portfolio/deployment.md) · [`release-checklist.md`](./docs/portfolio/release-checklist.md) · [`known-limitations.md`](./docs/portfolio/known-limitations.md)
- Source-of-truth product and SDD docs: [`AGENTS.md`](./AGENTS.md), [`docs/product-specs.md`](./docs/product-specs.md), [`docs/product-blueprint.md`](./docs/product-blueprint.md), [`docs/technical-arch-v1.1.md`](./docs/technical-arch-v1.1.md), [`docs/sdd/README.md`](./docs/sdd/README.md), [`docs/sdd/spec-index.md`](./docs/sdd/spec-index.md), [`docs/sdd/sprint-plan.md`](./docs/sdd/sprint-plan.md)
- Demo and operations: [`docs/demo/README.md`](./docs/demo/README.md), [`docs/demo/screens.md`](./docs/demo/screens.md), [`docs/operations/backup-restore.md`](./docs/operations/backup-restore.md)

## Scope boundaries and known limitations

- Payment and SMS are always simulated providers (`mock_payment`/`paystation_sim`, `none`/`mock`/`gotisms_sim`); real provider names are rejected in demo mode. Brevo SMTP is real outbound email and is explicit in cloud mode; `@demo.invalid`/`invalid.local` recipients never leave the app.
- Statutory filings produce draft working papers only with no compliance claim; bank feeds/consolidation/treasury (TRE-001) and payroll are deferred.
- In-memory API rate limiting is suited to a single-instance demo; a multi-replica deployment needs shared rate-limit storage.
- Cloud free-tier limits: Render free services sleep after inactivity (cold start), embedded worker pauses while asleep, Render disk is ephemeral and Neon/Redis free tiers have usage limits; see [`docs/portfolio/cloud-deployment.md`](./docs/portfolio/cloud-deployment.md).

## License

Repository source is provided for portfolio review; no third-party customer data or credentials are included.
