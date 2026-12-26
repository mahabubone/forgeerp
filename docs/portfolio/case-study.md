# ForgeERP — Portfolio Case Study

## Problem

Manufacturing businesses run procurement, inventory, production, sales and accounting as one chain of cause and effect. A demo that only shows isolated CRUD screens cannot demonstrate the hard parts: tenant isolation, transactional stock, exact money, immutable accounting and safe external integrations.

ForgeERP is a manufacturing-first ERP portfolio project built around a fictional Bangladeshi furniture manufacturer, **Northstar Furniture Works**, and one continuous story:

**Purchase raw materials → receive stock → plan production → consume materials → receive finished goods → sell and deliver → invoice → collect payment → inspect financials and audit history.**

## Architecture choices

- **Practical modular monolith:** one NestJS REST API, one React + Vite SPA, one PostgreSQL database, one shared shadcn-style UI package, pnpm + Turborepo. Feature modules communicate through direct NestJS DI. No microservices, CQRS, event bus or extra datastore.
- **Explicit integrity rules:** `numeric(18, 6)` money and quantities with scaled BigInt arithmetic; explicit currency and dated FX rates; transactional `stock_movements` ledger; `FOR UPDATE` row locks for reservations and deductions; balanced immutable journals with source-document uniqueness; explicit document state machines; append-only `audit_logs` enforced by database triggers.
- **Server-authoritative tenancy:** organization and permissions derive only from the authenticated session; API-level RBAC and negative cross-tenant tests protect every resource.
- **Bounded background work:** a single private BullMQ worker for session/report/backup/demo cleanup jobs under ADR 0001.

## Demo and integration safety

- **Integration simulator (ADR 0002, INTEG-001, INTEG-002):** local/CI uses an in-process `mock_payment` provider with HMAC-signed callbacks, sanitized event records, idempotency keys, row locking, and exactly-once invoice settlement through existing finance services. The free-tier cloud profile adds external ESS mock simulators: `paystation_sim` hosted checkout with per-request callback tokens and status-v2 verification, and `gotisms_sim` for a narrow fictional receipt-SMS log; no real money or SMS moves. Failure, timeout, pending, duplicate, mismatch and invalid-token/invalid-signature paths are tested; real provider names are rejected.
- **Isolated demo workspaces (ADR 0003, DEMO-001):** each visitor gets a fresh, seeded, time-limited Northstar organization with a least-privilege role preset. Global + per-IP active caps, rate limits, immediate end-of-session teardown and hourly cleanup protect the host. Non-demo data is provably untouched.
- **Honest limitations:** statutory filings are draft working papers; payment and SMS are simulated only (in-process locally, ESS mock simulators in the cloud profile). Brevo SMTP may send real transactional email in the cloud profile per owner direction, while `@demo.invalid`/`invalid.local` recipients are always simulated. The public demo is explicitly a portfolio showcase.

## Hardening and verification

- Enforced MFA at login, hardened security headers/CSP/HSTS, CSRF, trusted-proxy configuration, fail-closed production config, server-side rate limiting and org-scoped user administration.
- Automated tests at unit, integration, API, API-workflow E2E and Playwright browser levels, including axe accessibility checks, visual baselines, concurrent duplicate-callback tests and demo isolation tests.
- Security dependency upgrade (ADR 0004) brought `pnpm audit --prod` to **no known vulnerabilities**, with all suites re-run afterwards.
- Backup/restore drill executed locally and verified.

## Trade-offs and follow-up

- In-memory rate limiting is suited to a single API instance; a multi-instance deployment would need shared limit state.
- Historical inventory valuation (`asOf`), richer PDF exports and scheduled report attachments remain incremental improvements; current limitations are listed in `known-limitations.md`.
- Public free-tier cloud deployment is **live** at **https://forgerp-demo.netlify.app** and **https://forgerp-api.onrender.com** (Netlify + Render + Neon + Upstash TLS Redis + ESS simulators + Brevo SMTP; runbook and live smoke in [`cloud-deployment.md`](./cloud-deployment.md)); the historical VPS baseline remains owner-gated. See ADR 0005.
