<h1 align="center">ForgeERP</h1>

<p align="center">
  <strong>Manufacturing &amp; Business Operations Platform</strong><br/>
  A full-stack ERP portfolio project that connects procurement, inventory, production, sales and finance into one traceable story.
</p>

<p align="center">
  <a href="https://forgerp-demo.netlify.app"><strong>Live Demo</strong></a> ·
  <a href="https://forgerp-demo.netlify.app/demo">Start a Demo Workspace</a> ·
  <a href="https://forgerp-demo.netlify.app/features">Product Features</a> ·
  <a href="https://forgerp-demo.netlify.app/architecture">Architecture</a>
</p>

![ForgeERP public landing page](docs/demo/screenshots/27-public-landing.png)

## What is ForgeERP?

ForgeERP is a started-from-scratch ERP portfolio project built around **Northstar Furniture Works**, a fictional furniture manufacturer in Bangladesh (BDT · Asia/Dhaka).

Most portfolio apps demonstrate isolated CRUD screens. ForgeERP is built to demonstrate the harder parts of real business software: **one connected chain of cause and effect** where a purchasing decision changes inventory, production consumes the right materials, sales reserves and fulfils stock, invoices become balanced accounting entries, and every step leaves a trace in the audit history.

```text
Procure raw materials → Receive stock → Plan production → Issue materials
→ Record finished goods → Sell & deliver → Invoice → Simulate payment
→ Inspect financial reports → Trace every change in audit history
```

> **Portfolio showcase:** This is a fictional-data demonstration project, not a commercial ERP product and not certified or legally compliant for real business use. No real money or SMS moves. See [Honest scope & limitations](#honest-scope--limitations).

## Try the live demo

**→ [https://forgerp-demo.netlify.app](https://forgerp-demo.netlify.app)**

1. Open the landing page to see the product story, real application screenshots and architecture.
2. Go to **Demo** and start an interactive demo workspace — no account or shared password required.
3. Pick a role preset (Executive Viewer, Warehouse, Production, Sales or Demo Administrator).
4. Follow the workflow: purchase order → goods receipt → stock → work order → delivery → invoice → simulated payment → financial reports → audit history.
5. Visit **Integration Lab** to inspect simulated payment requests, verified provider callbacks, duplicate-callback protection and the fictional receipt-SMS log.

**Free-tier note:** The API is hosted on Render's free tier and sleeps after inactivity. The web app checks API health before loading and shows a lightweight animated wake-up dialog while Render starts; it retries automatically and closes itself once the API responds. If the API sleeps later in an open tab, the same dialog reopens and active data refreshes after recovery. No manual refresh is needed.

Live API health endpoint: [https://forgerp-api.onrender.com/api/v1/health/live](https://forgerp-api.onrender.com/api/v1/health/live)

## A look inside

| Operations overview | Procurement |
| --- | --- |
| ![Business overview dashboard](docs/demo/screenshots/02-overview.png) | ![Purchase orders](docs/demo/screenshots/08-purchase-orders.png) |
| **Manufacturing** | **Invoices & payments** |
| ![Work orders](docs/demo/screenshots/12-work-orders.png) | ![Invoices and payments](docs/demo/screenshots/15-invoices-payments.png) |
| **Finance reporting** | **Audit history** |
| ![Financial reports](docs/demo/screenshots/17-finance-reports.png) | ![Audit history](docs/demo/screenshots/25-audit-history.png) |

More real captures of the running application are in [`docs/portfolio/screenshot-metadata.md`](docs/portfolio/screenshot-metadata.md) and [`docs/demo/screenshots`](docs/demo/screenshots).

## What is inside

| Area | Highlights |
| --- | --- |
| **Organization & access** | Multi-tenant organizations, memberships, 47 granular permissions, starter roles, MFA, session management, CSRF and login hardening. |
| **Catalog & partners** | Exact-decimal product prices, unit conversions, product tracking rules, customers and suppliers. |
| **Inventory** | On-hand, reserved and available stock; traceable movement ledger; transfers, adjustments, stock counts and reservations. |
| **Procurement** | Purchase requisitions, purchase orders, goods receipts, goods issues, supplier bills, returns and payables. |
| **Manufacturing** | Versioned active bills of materials, work orders, material issues, production output and material cost capitalization. |
| **Sales** | Quotations, sales orders with stock reservation, deliveries, customer returns and credit notes. |
| **Finance** | Chart of accounts, immutable double-entry journals, invoices, receipts, supplier payments, FX rates, cash flow, reconciliations and financial reports. |
| **Platform & reporting** | Operations dashboard, CSV/PDF exports, notifications, scheduled report emails, append-only audit history, backup/restore tooling and email delivery logs. |
| **Integration Lab** | Simulated payment provider workflows, signed callbacks, potential duplicate/replay handling and simulated receipt SMS delivery log. |

## The connected workflow

1. **Procure & receive.** Approve a purchase order and post a goods receipt into the raw-material warehouse. Inventory balances update through traceable stock movements.
2. **Produce.** Release a work order from an active BOM, issue materials and record finished goods. Material cost is capitalized into finished-goods weighted-average cost.
3. **Sell & deliver.** Confirm a sales order to reserve stock, post the delivery and issue the invoice. Reservation and fulfillment use locked, transactional stock changes.
4. **Collect.** Settle the invoice through the simulated payment flow. A verified confirmation creates one receipt, one allocation and one balanced cash/AR journal — duplicates are ignored.
5. **Inspect.** Drill from dashboard KPIs into stock movements, posted journals, trial balance, profit & loss, balance sheet, cash flow and append-only audit history.

## Engineering highlights

**Money and inventory that stay trustworthy.**
Money and quantities use PostgreSQL `numeric(18, 6)` and scaled BigInt arithmetic — never JavaScript floating-point math. Stock changes are recorded as a movement ledger with source-document references; reservations and deductions lock balance rows `FOR UPDATE`. Posted journals are balanced and immutable; corrections use documented reversals. Explicit document state machines, idempotency keys and unique constraints prevent duplicate stock or financial effects.

**Multi-tenant and secure by construction.**
The active organization and permissions are derived only from the authenticated session — never trusted from the client. The API enforces role-based permissions on every protected resource, with negative cross-tenant tests covering reads, mutations, exports and admin actions. Authentication uses scrypt password hashing, httpOnly session cookies, enforced MFA at login, account lockout, CSRF protection, security headers and rate limiting.

**A demo that is safe to share.**
Every visitor gets a fresh, isolated, time-limited demo organization seeded with fictional Northstar data and a least-privilege role preset. Active workspace caps, per-IP throttling, immediate end-of-session teardown and automatic cleanup keep visitor workspaces separated. Payment, callback and SMS provider logic is simulated; real provider names are rejected in demo mode.

**Integrations with real failure semantics.**
Local development uses an in-process mock payment provider with HMAC-signed callbacks. The live cloud profile integrates external mock simulators: **ESS PayStation** hosted checkout with per-request callback tokens, server-side status-v2 verification and exactly-once settlement, plus **ESS GotiSMS** for a narrow fictional receipt-SMS delivery log. Duplicate callbacks, mismatches and timeouts are handled explicitly. Brevo SMTP can send real transactional email for non-demo recipients while demo/invalid addresses stay simulated.

**Free-tier deployment and reliability.**
The public demo runs on free tiers: Netlify (React SPA + `/api` proxy + security headers), Render (NestJS API + embedded BullMQ worker), Neon PostgreSQL, Upstash Redis over TLS, ESS mock simulators and Brevo SMTP. The web app's wake gate handles Render cold starts and mid-session sleeps with an accessible wake dialog, automatic retry/backoff, manual **Retry now**, and automatic query refresh on recovery.

**Verified at multiple levels.**
626 automated tests pass across API unit (141), web unit (102), database integration (137), API (120), API-workflow E2E (19) and Playwright browser E2E (107, including accessibility and visual regression checks). The live smoke verified demo start through the Netlify proxy → ESS hosted checkout → payment → status-v2 IPN settlement → receipt + journal → balanced trial balance → masked SMS log → duplicate IPN replay ignored → workspace teardown, plus worker cleanup from Upstash Redis. `pnpm audit --prod` reports no known vulnerabilities.

## Architecture

```mermaid
flowchart LR
    visitor[Visitor] --> netlify["Netlify<br/>React + Vite SPA<br/>/api proxy + security headers"]
    netlify --> render["Render Web Service<br/>NestJS API + embedded BullMQ worker"]
    render --> neon[(Neon PostgreSQL)]
    render --> redis[(Upstash Redis · TLS)]
    render --> ess["ESS mock simulators<br/>PayStation hosted checkout + GotiSMS"]
    render --> smtp["Brevo SMTP<br/>non-demo email only"]
```

ForgeERP is a practical **modular monolith** designed to stay understandable for a small team:

- `apps/api` — one NestJS REST API (`/api/v1`), feature modules communicating through direct dependency injection, Drizzle ORM and PostgreSQL.
- `apps/web` — one React + Vite single-page application with TanStack Router, Query, Table and Form, plus the shared UI system.
- `packages/ui` — shared shadcn-style design tokens and accessible primitives.
- Background work — one BullMQ worker for cleanup, scheduled reports and optional backup/restore jobs (embedded in the Render service in the live free-tier deployment).

**Stack:** NestJS 11 · React 19 · TypeScript · Vite 7 · PostgreSQL 16 local / Neon PostgreSQL 17 cloud · Drizzle ORM · TanStack Router / Query / Table / Form · Tailwind CSS 3 · BullMQ · Upstash Redis · Vitest · Playwright · pnpm · Turborepo.

## Honest scope & limitations

- **Portfolio project, not a commercial ERP.** All business data is fictional. The public demo is a showcase, not a certified accounting, payroll, tax or statutory filing system.
- **Payments & SMS are simulated.** No real payment provider or SMS gateway is used. The cloud profile contacts external mock simulators (ESS PayStation and GotiSMS) and may use Brevo SMTP for real transactional email; `@demo.invalid` and `invalid.local` recipients never leave the app.
- **Statutory filings are drafts.** Generated filings are working papers with a reviewer field and an explicit no-compliance-claim banner; nothing is submitted to any authority.
- **Some modules are intentionally out of scope.** Payroll, bank feeds and production tax filing submission are not included; consolidation is basic and schedules send summary emails rather than attached exports.
- **Free-tier constraints.** Render sleeps after inactivity, which also pauses the embedded worker; the web wake dialog handles the cold-start experience. Render disk is ephemeral, cloud backups rely on Neon's provider backups rather than local `pg_dump`, and rate limiting assumes a single API instance. External ESS simulator availability is outside this repository.

## Project deep dives

- [Portfolio case study](docs/portfolio/case-study.md) — the problem, decisions and trade-offs behind ForgeERP
- [Architecture & data flow](docs/portfolio/architecture.md) — modules, request flow, multi-tenancy and data integrity
- [Core workflows & evidence](docs/portfolio/core-workflows.md) — how procure-to-report workflows map to API and persistence
- [Integration simulator contract](docs/portfolio/integration-simulator-spec.md) — payment state machine, callbacks and test matrix
- [Free-tier cloud deployment runbook](docs/portfolio/cloud-deployment.md) — providers, secrets checklist, wake gate and live verification
- [Security & demo safety](docs/portfolio/security-and-demo-safety.md) — controls, demo isolation and public-exposure notes
- [Known limitations](docs/portfolio/known-limitations.md) — an explicit, current list of what is not modelled

## About

ForgeERP was designed and built by **[Mahabub](https://github.com/mahabubone)** as an end-to-end product and software engineering portfolio project — covering product definition, UI/UX, backend architecture, data integrity, security, integrations, automated testing and free-tier cloud deployment.

Repository source is shared for portfolio review. No third-party customer data or credentials are included.
