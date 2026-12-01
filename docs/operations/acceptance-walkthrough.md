# ForgeERP — P0 Acceptance Walkthrough

> Results from the 2026-12-01 hardening and gap-closure pass. Automated suites: `pnpm test:all` (220 tests) and `pnpm --filter @forgerp/web test:e2e` (3 browser tests).

| ID | Scenario | Automated coverage | Result |
| -- | -------- | ------------------ | ------ |
| E2E-01 | Organization setup | S1 API/E2E suites | Pass |
| E2E-02 | Permission enforcement | S1/S3/S4/S7 API tests | Pass |
| E2E-03 | Product setup | S2 API/E2E suites | Pass |
| E2E-04 | Procurement receipt | S4 API/E2E suites | Pass |
| E2E-05 | Inventory transfer | INV-006 integration + gap API | Pass |
| E2E-06 | Production execution | S5 API/E2E suites | Pass |
| E2E-07 | Sales fulfillment | S6 API/E2E suites | Pass |
| E2E-08 | Customer payment | S7 API/E2E suites | Pass |
| E2E-09 | Supplier payment | S7 API/E2E suites | Pass |
| E2E-10 | Accounting integrity | S7 API/E2E suites | Pass |
| E2E-11 | Auditability | S8 API/E2E suites + ActivityPanel | Pass |
| E2E-12 | Reporting | S7/S8 API/E2E suites + incoming/low-stock | Pass |
| Browser | Login, notifications, stock overview | Playwright smoke suite | Pass |

## How to reproduce

```bash
docker compose up -d postgres
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm test:all
pnpm --filter @forgerp/web test:e2e
```

The browser suite starts the web server automatically and expects the API on port 3000.

## Gap-closure coverage (2026-12-01)

- **INV-006:** transfers, adjustments, and stock counts with paired, traceable movements (`gap-inventory.int.spec.ts`, `gap.api.spec.ts`).
- **CONFIG-001:** payment terms, tax rates, and concurrency-safe document numbering (`gap-config.int.spec.ts`, `gap.api.spec.ts`).
- **FIN-007:** cash/bank accounts with opening journals and org scoping (`gap-finance.int.spec.ts`, `gap.api.spec.ts`).
- **REP-002:** incoming quantity from open purchase orders, low-stock notifications, unread badge, document activity panels, and print-friendly views (`gap-reporting.int.spec.ts`, Playwright stock overview).

## Known limitations

- Browser E2E covers login, notifications, and the stock overview; deeper UI flows are covered by API E2E.
- Branches (G-12) remain deferred with ORG-002.
- Statutory tax, payroll, cash flow, and multi-currency are out of P0 scope.
- Print views use browser print CSS; PDF generation is deferred.