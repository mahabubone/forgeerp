# ForgeERP

ForgeERP is a manufacturing-first ERP and business operations platform. This repository implements the **complete P0 scope (Sprints 1–8) plus the P0 gap-closure slices**: organization/access, catalog and partners, inventory (including transfers, adjustments, and stock counts), procurement, manufacturing, sales, finance (including cash/bank accounts), and reporting/audit/notifications with demo data.

## Source-of-truth documents

- [`AGENTS.md`](./AGENTS.md) — repository-wide agent instructions and the non-negotiable architecture baseline.
- [`docs/product-specs.md`](./docs/product-specs.md) — product scope, business rules, acceptance criteria, release plan, and end-to-end scenarios.
- [`docs/product-blueprint.md`](./docs/product-blueprint.md) — navigation, journeys, shared page patterns, and the demo scenario.
- [`docs/technical-arch-v1.1.md`](./docs/technical-arch-v1.1.md) — approved technology stack and architecture decisions.
- [`docs/sdd/README.md`](./docs/sdd/README.md) — specification-driven development process; planned features are listed in [`docs/sdd/spec-index.md`](./docs/sdd/spec-index.md).
- [`docs/sdd/sprint-plan.md`](./docs/sdd/sprint-plan.md) — major implementation plan and consent record. Each sprint is SDD-first: specs are written and confirmed by the user before implementation; consent is slice-scoped and required again for the next sprint.

## Local development

Prerequisites: Node.js 24+, pnpm 12+, Docker (for local PostgreSQL only).

```bash
cp .env.example .env
docker compose up -d postgres redis
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- API: `http://localhost:3000/api/v1` (Swagger: `http://localhost:3000/api/docs`)
- Worker: `pnpm worker` (BullMQ background jobs; requires Redis)
- Web: `http://localhost:5173` (proxies `/api` to the API)
- Seed logins (password from `.env`, default `change-me`): `admin@forgerp.local`, `warehouse@forgerp.local`, `viewer@forgerp.local`

`pnpm db:generate` creates a new migration after a schema change; review the generated SQL before applying it.

## Tests

Follow progressive test-driven development (`docs/sdd/testing-strategy.md`): unit → integration → API → E2E.

```bash
pnpm lint             # ESLint across the workspace
pnpm test:unit        # business rules, validation, web helpers (no database)
pnpm test:integration # Drizzle/PostgreSQL constraints, transactions, tenant isolation
pnpm test:api         # in-process REST API validation, authorization, response shape
pnpm test:e2e         # API workflow E2E
pnpm test:all         # all API levels in order
pnpm test:coverage    # unit coverage with baseline thresholds
pnpm test:contract    # API (Drizzle) ↔ web type drift check

# Browser E2E (94 tests: 9 failure-path + 10 smoke/page-load + 2 full-cycle + 44 accessibility + 7 module failures + 13 list failures + 3 visual; requires API on :3000)
pnpm --filter @forgerp/web test:e2e
```

Integration, API, and E2E suites use a dedicated `forgerp_test` database (`TEST_DATABASE_URL`); `pnpm test:db:prepare` creates and migrates it automatically.

## Demo walkthrough

With the API and web running and `pnpm db:seed` completed:

1. Sign in as `admin@forgerp.local` (password from `.env`, default `change-me`).
2. Open Overview to see KPIs from the seeded Northstar Furniture Works data.
3. Inspect Catalog, Inventory, Procurement, Manufacturing, Sales, and Finance records.
4. Open Notifications and Audit History to see events and traceability.
5. Follow [`docs/operations/acceptance-walkthrough.md`](./docs/operations/acceptance-walkthrough.md) for the full acceptance checklist.
6. Use [`docs/demo/README.md`](./docs/demo/README.md) and [`docs/demo/screens.md`](./docs/demo/screens.md) for demo deployment, presenter scripts, and the screen pack.
7. Use [`docs/demo/video-showcase/README.md`](./docs/demo/video-showcase/README.md) for the client-facing YouTube demo playlist, runbooks, and recording tracker.

Backup and restore steps are in [`docs/operations/backup-restore.md`](./docs/operations/backup-restore.md).

## Workspace

- `apps/api` — NestJS REST API, Drizzle ORM, PostgreSQL.
- `apps/web` — React/Vite SPA with TanStack Router, Query, Table, and Form.
- `packages/ui` — shared customized shadcn-style design system.

## Current status

- All P0 specs (Sprints 1–8) are **Verified** under `docs/sdd/specs/`; progressive test-driven development was followed and results are recorded in each spec.
- The P0 gap-closure specs (INV-006, CONFIG-001, FIN-007, REP-002) are **Verified**; see `docs/sdd/gap-closure-plan.md`.
- Post-P0 slices are **Verified**: P1 branches (ORG-002), P2 returns/credit notes (SALES-006, PROC-005), P3 finance depth (FIN-008); see `docs/sdd/post-p0-plan.md`.
- Remaining-work slices are **Verified**: R1 print/PDF (DOC-001), R2 browser E2E, R3 multi-currency (FIN-009), R4 CRM/HRM/fixed assets (CRM-001, HRM-001, AST-001); see `docs/sdd/remaining-plan.md`.
- The implementation plan is **Complete**; sprint consent is recorded in `docs/sdd/sprint-plan.md` §8.
- Statutory filings (STAT-001) produce **draft summaries only** with a placeholder reviewer; no compliance claim. Bank feeds/consolidation/treasury (TRE-001) are deferred; manual statement import (FIN-010) and consolidation (TRE-002) are available.
- Operational-readiness slices O1–O14 are Verified: password lifecycle, account onboarding, session control, MFA, email delivery, scheduled reports, PDF export, audit retention, observability, config validation, uploads, backup automation, performance measurement, privacy.
- Verification: `pnpm lint`, `pnpm typecheck`, `pnpm test:all` (441 tests), `pnpm build`, and Playwright (94 browser tests) pass.

## Next work

See `docs/audits/operational-readiness-gaps-audit.md` for operational gaps and `docs/sdd/operational-readiness-plan.md` for the verified slices. Follow the release sequence in `docs/product-specs.md` §24 and the specification-first workflow in `docs/sdd/workflow.md`. For each sprint, write the feature specs, obtain user confirmation and implementation consent, then implement and verify before requesting consent for the next sprint. Statutory work requires jurisdiction-specific legal/tax review before any compliance claim. See `docs/audits/` for release-readiness and test-hardening audits.
