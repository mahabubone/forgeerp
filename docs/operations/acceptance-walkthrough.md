# ForgeERP — Product Acceptance Walkthrough

> **Updated:** 2026-12-02  
> **Automated evidence (updated 2026-12-26):** `pnpm test:all` — 417 tests passing (141 API unit, 137 integration, 120 API, 19 API-workflow E2E), plus 102 web unit tests. `pnpm --filter @forgerp/web test:e2e` — 107 Playwright tests passing (including 48 accessibility checks, isolated demo → simulated payment, and Integration Lab failure/pending/read-only role scenarios). `pnpm lint`, `pnpm typecheck`, `pnpm build` pass. See `docs/portfolio/release-checklist.md`.

---

## 1. Final product acceptance statement (`docs/product-specs.md` §29)

Each item below is backed by automated tests. **Human UAT sign-off is still pending** (see §4).

| §29 | Acceptance statement | Automated evidence | Result |
| --- | -------------------- | ------------------ | ------ |
| 1 | Set up users, roles, products, customers, suppliers, warehouses | S1/S2 suites; `foundation.api.spec.ts`, `catalog.api.spec.ts`, `partners.api.spec.ts`, `inventory.api.spec.ts`; Playwright `page-load-smoke.spec.ts` | Pass |
| 2 | Purchase and receive raw materials | `procurement-workflow.e2e.spec.ts`, `procurement.api.spec.ts`, `procurement.int.spec.ts` | Pass |
| 3 | Inspect and transfer inventory | `inventory-workflow.e2e.spec.ts`, `gap-inventory.int.spec.ts`, `gap.api.spec.ts`; Playwright stock overview | Pass |
| 4 | Define a BOM and execute a work order | `manufacturing-workflow.e2e.spec.ts`, `manufacturing.api.spec.ts`, `manufacturing.int.spec.ts` | Pass |
| 5 | Receive finished goods into inventory | `manufacturing-workflow.e2e.spec.ts` (production output → stock movement), `inventory.int.spec.ts` | Pass |
| 6 | Create a customer order and deliver finished goods | `sales-workflow.e2e.spec.ts`, `sales.api.spec.ts`, `sales.int.spec.ts`; Playwright sales orders page | Pass |
| 7 | Invoice the customer and record payment | `finance-workflow.e2e.spec.ts`, `finance.api.spec.ts`, `finance.int.spec.ts`; Playwright print-invoice view | Pass |
| 8 | Record supplier bills and payments | `finance-workflow.e2e.spec.ts`, `finance.api.spec.ts`, `finance.int.spec.ts` | Pass |
| 9 | Inspect stock movements and accounting entries | `inventory-workflow.e2e.spec.ts`, `finance.int.spec.ts` (ledger/trial balance), `reporting.api.spec.ts` | Pass |
| 10 | Review operational reports and basic financial statements | `reporting-workflow.e2e.spec.ts`, `finance-depth.int.spec.ts` (cash flow), `finance.api.spec.ts` | Pass |
| 11 | Trace important actions to the user and source document | `AUDIT-001` suite, `reporting.int.spec.ts`, `gap-reporting.int.spec.ts`, ActivityPanel | Pass |

## 2. Scenario checklist (E2E-01…E2E-12)

| ID | Scenario | Automated coverage | Result |
| -- | -------- | ------------------ | ------ |
| E2E-01 | Organization setup | S1 API/E2E suites | Pass |
| E2E-02 | Permission enforcement | S1/S3/S4/S7 API tests | Pass |
| E2E-03 | Product setup | S2 API/E2E suites | Pass |
| E2E-04 | Procurement receipt | S4 API/E2E suites | Pass |
| E2E-05 | Inventory transfer | INV-006 integration + API | Pass |
| E2E-06 | Production execution | S5 API/E2E suites | Pass |
| E2E-07 | Sales fulfillment | S6 API/E2E suites | Pass |
| E2E-08 | Customer payment | S7 API/E2E suites | Pass |
| E2E-09 | Supplier payment | S7 API/E2E suites | Pass |
| E2E-10 | Accounting integrity | S7 API/E2E suites | Pass |
| E2E-11 | Auditability | S8 API/E2E suites + ActivityPanel | Pass |
| E2E-12 | Reporting | S7/S8 API/E2E suites + incoming/low-stock | Pass |
| Browser | Failures, smoke/page-load, full cycle, accessibility, form/list failures, visual, isolated demo, Integration Lab roles/failure/pending, API wake gate cold/warm/mid-session recovery | 107 Playwright tests | Pass |

## 3. How to reproduce

```bash
docker compose up -d postgres
cp .env.example .env          # replace BOOTSTRAP_ADMIN_PASSWORD before staging use
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev                       # API :3000, web :5173

# In another terminal:
pnpm test:all
pnpm --filter @forgerp/web test:e2e   # requires API on :3000; starts web automatically
```

The seeded organization is **Northstar Furniture Works**. Sign in as `admin@forgerp.local` (password from `.env`; default `change-me` for local demo only) and follow the README demo walkthrough.

## 4. Sign-off

- **Automated evidence:** complete — all §29 items pass at unit/integration/API/E2E levels.
- **UAT reviewer:** _pending_ — no named reviewer has signed off the coherent business cycle in the UI.
- **UAT date:** _pending_.
- **Reviewer decision:** _pending_.
- **Demo reset:** re-running `pnpm db:seed` is idempotent by organization; for a clean demo, drop and recreate the database, then migrate and seed.

## 5. Known limitations (read before accepting)

- Statutory filings (STAT-001) are **draft summaries only** with a placeholder reviewer; no approval/submission endpoint and no compliance claim.
- Bank feeds, cash pooling, and advanced treasury (TRE-001) are deferred; manual statement import (FIN-010) and consolidation (TRE-002) are available.
- Foreign-currency receipts and payments must be unallocated; second-currency allocations are rejected to keep allocation math correct.
- Document printing uses browser print/save-as-PDF; server-side PDF generation is deferred.
- Branch scoping assigns one branch per membership; separate legal-entity sub-ledgers are out of scope.
- Browser E2E is 9 failure-path, 10 smoke/page-load, 2 full business-cycle, 44 accessibility, 7 module-failure, 13 list-failure, and 3 visual tests; it is not an exhaustive UI suite for every form.

## 6. Related audits

- [`docs/audits/release-readiness-audit.md`](../audits/release-readiness-audit.md)
- [`docs/audits/test-hardening-user-acceptance-audit.md`](../audits/test-hardening-user-acceptance-audit.md)
