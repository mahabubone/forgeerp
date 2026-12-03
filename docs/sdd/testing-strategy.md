# ForgeERP — Progressive Test-Driven Development Strategy

> **Document:** Testing standard for SDD features  
> **Status:** Active working standard  
> **Version:** 1.0  
> **Created:** 2026-11-30  
> **Related:** [`workflow.md`](./workflow.md), [`specification-standards.md`](./specification-standards.md), [`sprint-plan.md`](./sprint-plan.md), [`../../AGENTS.md`](../../AGENTS.md) §8

---

## 1. Principle

ForgeERP uses **test-driven progressive development**. For every feature, write the test before the implementation, and move through levels in order:

```text
Acceptance criteria → unit test (RED) → minimal implementation (GREEN)
→ integration test → API test → end-to-end test → refactor → Verified
```

A feature is not complete because its UI renders or its endpoint returns success. It is `Verified` only when the required test levels pass and the acceptance criteria are checked.

## 2. Test levels

| Level | Scope | Required for | Command | Environment |
| ----- | ----- | ------------ | ------- | ----------- |
| 1. Unit | Calculations, validation, state transitions, permission merging, pure helpers | Every feature | `pnpm test:unit` | No database, no network |
| 2. Integration | Drizzle queries, constraints, transactions, organization scoping, concurrency | Every feature that persists data | `pnpm test:integration` | PostgreSQL test database |
| 3. API | Validation errors, authorization, response shape, status codes, field projection | Every feature with REST endpoints | `pnpm test:api` | In-process Nest app + test database |
| 4. E2E | Complete business workflow across modules and UI entry points | Each sprint's main workflow; every critical cross-module scenario | `pnpm test:e2e` | In-process Nest app + test database; browser E2E when available |

Progress is **additive**: do not skip a lower level because a higher one exists. A higher-level test does not replace a unit test for a business rule.

## 3. TDD loop for a feature

1. Read the approved feature spec and its acceptance criteria.
2. Write the smallest failing unit test for one rule or criterion (RED).
3. Implement the smallest change that makes it pass (GREEN).
4. Refactor while the unit tests stay green.
5. Add the integration test for persistence/transaction/scoping behavior.
6. Add the API test for validation, authorization, and response shape.
7. Add or extend the E2E test for the sprint workflow.
8. Run all required levels; record commands and actual results in the spec's completion record.
9. Only then mark the spec `Verified`.

If a test cannot be written because behavior is unclear, stop. Record the question in the spec; do not implement the ambiguity.

## 4. Test data rules

- Integration and API/E2E tests MUST use a dedicated test database (`TEST_DATABASE_URL`), never the development database.
- Test setup creates the database if needed and applies migrations before the suite.
- Every test isolates its data (transaction rollback or truncate) so ordering does not matter.
- Use fixed, fictional organization and user records seeded by the test itself.
- Never use real credentials, customer data, or production connection strings.

## 5. Naming and layout

```text
apps/api/src/**/*.spec.ts          unit tests (no DB)
apps/api/test/integration/*.int.spec.ts   Drizzle/PostgreSQL integration tests
apps/api/test/api/*.api.spec.ts    in-process REST API tests
apps/api/test/e2e/*.e2e.spec.ts    complete workflow tests
apps/web/src/**/*.test.ts          unit/component tests
```

## 6. Definition of Done linkage

The `Verified` status in `workflow.md` requires:

- [ ] Unit tests for business rules and validation.
- [ ] Integration tests for persistence, constraints, transactions, and tenant isolation.
- [ ] API tests for validation, authorization, and response shape.
- [ ] E2E coverage for the sprint's main workflow, or a recorded reason why browser E2E is unavailable.
- [ ] All required suites actually run and passing, with commands recorded.

`Implemented` means code exists and manual checks passed, but one or more required test levels are still missing. Do not promote `Implemented` to `Verified` without those levels.

## 7. Current state

S1 and S2 were initially implemented with unit tests and manual API checks; the remaining levels were backfilled before Sprint 3. Sprints 3–8 and all later slices (gap closure, P1–P3, R1–R6b, R5, A1) were implemented test-first: failing unit tests before helpers, failing integration tests before schemas and services, failing API tests before controllers. On 2026-12-03 `pnpm test:all` passed all 322 tests (73 API unit, 69 web unit, 93 integration, 70 API, 17 E2E). Results are recorded in `sprint-plan.md` §7, `post-p0-plan.md` §6, `remaining-plan.md` §6/§7, and in each spec's completion record.

Browser E2E is available: `pnpm --filter @forgerp/web test:e2e` runs 73 Playwright tests against the seeded demo:

- 9 failure-path tests (invalid/empty login, unauthenticated deep link, injected 500 with retry, 409 conflict keeps form open, read-only viewer write rejected 403, no-results state, unknown print id error, logout invalidation).
- 10 smoke/page-load tests.
- 2 full business-cycle tests (procurement → production → sales → finance with over-receipt, over-issue, over-delivery rejections, and a duplicate-submission guard).
- 44 accessibility tests (axe serious/critical checks on login and all 43 static routes).
- 7 module-level negative tests (employee, asset, exchange rate, branch, warehouse, supplier, journal).
- 1 visual regression baseline for the deterministic login screen.

The expanded tests exposed real defects that were fixed: duplicate PO submission (global in-flight POST dedupe in the API client plus a UI guard), serious color-contrast violations in shared UI tokens, a non-focusable scrollable table region, an unlabeled notifications filter, and an address object rendered as a React child on the warehouses page. Coverage is measured with `pnpm test:coverage`, API↔web type drift with `pnpm test:contract` (31 shared types), HTTP smoke with `pnpm test:load`, and a multi-endpoint scenario with `pnpm test:load:scenario`. Remaining gaps: component tests for every page, exhaustive negative UI paths per module, security-feature tests for features not yet implemented, and full performance/visual baselines across all screens.

## 8. Change control

Any change to a business rule or acceptance criterion MUST start with a failing test at the lowest relevant level, then update the spec. Never change a posted-document, inventory, financial, or permission rule without a corresponding test change.
