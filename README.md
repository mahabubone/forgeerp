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
docker compose up -d postgres
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- API: `http://localhost:3000/api/v1` (Swagger: `http://localhost:3000/api/docs`)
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

# Browser E2E (requires API on :3000; starts web automatically)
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

Backup and restore steps are in [`docs/operations/backup-restore.md`](./docs/operations/backup-restore.md).

## Workspace

- `apps/api` — NestJS REST API, Drizzle ORM, PostgreSQL.
- `apps/web` — React/Vite SPA with TanStack Router, Query, Table, and Form.
- `packages/ui` — shared customized shadcn-style design system.

## Current status

- All P0 specs (Sprints 1–8) are **Verified** under `docs/sdd/specs/`; progressive test-driven development was followed and results are recorded in each spec.
- The P0 gap-closure specs (INV-006, CONFIG-001, FIN-007, REP-002) are **Verified**; see `docs/sdd/gap-closure-plan.md`.
- The implementation plan is **Complete**; S1–S8 consent are recorded in `docs/sdd/sprint-plan.md` §8.
- Remaining work is post-P0: branches, returns, credit notes, cash flow, statutory filings, multi-currency, CRM/HRM/assets, and broader browser E2E coverage.

## Next work

Follow the release sequence in `docs/product-specs.md` §24 and the specification-first workflow in `docs/sdd/workflow.md`. For each sprint, write the feature specs, obtain user confirmation and implementation consent, then implement and verify before requesting consent for the next sprint.
