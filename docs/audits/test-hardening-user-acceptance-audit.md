# ForgeERP — Test Hardening & User Acceptance Audit

> **Date:** 2026-12-02  
> **Scope:** Test-suite robustness, progressive-TDD compliance, and user-acceptance evidence for demo/pilot.  
> **Basis:** `docs/sdd/testing-strategy.md`, `docs/product-specs.md` §29, `docs/operations/acceptance-walkthrough.md`, `README.md`, test-suite inventory, CI workflow, and current test results.  
> **Note:** Read-only audit; no code changed.

---

## 1. Test pyramid — current state

| Level | Files | Tests | Status |
| ----- | ----- | ----- | ------ |
| Unit (API pure helpers) | 20 `apps/api/src/**/*.spec.ts` | 69 | Strong coverage of math, validation, state rules, decimal/money helpers |
| Unit (web helpers) | 11 `apps/web/src/**/*.test.ts` | 65 | Covers decimal, lib helpers, API client, permission merging |
| Integration (Drizzle/PostgreSQL) | 21 `apps/api/test/integration/*.int.spec.ts` | 85 | Constraints, transactions, org scoping, concurrency, idempotency |
| API (in-process REST) | 16 `apps/api/test/api/*.api.spec.ts` | 64 | Validation, authorization, status codes, response shapes |
| API-workflow E2E | 15 `apps/api/test/e2e/*.e2e.spec.ts` | 17 | One workflow per slice/sprint |
| Browser (Playwright) | 3 `apps/web/e2e/*.spec.ts` | 9 | Smoke page loads, stock overview, print view |

- `pnpm test:all` — 300 tests pass; Playwright — 9 tests pass; lint/typecheck/build pass.
- Progressive TDD was followed per sprint record (`sprint-plan.md` §7, spec completion records).
- CI runs unit/integration/API/E2E and browser jobs.

## 2. Test-hardening gaps

| Priority | Gap | Evidence / impact |
| -------- | --- | ----------------- |
| High | **Testing strategy document is stale.** §7 still says 192 tests and "browser E2E not available"; actual suite is 300 tests with 9 Playwright tests. §4 names `DATABASE_URL_TEST` but the code uses `TEST_DATABASE_URL`. | Misleading process source of truth. |
| High | **No coverage measurement or thresholds.** No `coverage` config in any vitest/vite config; branch coverage unknown. | Cannot quantify hardening or guard regressions. |
| High | **Web tests are pure helper tests only.** No React component/render tests, no Testing Library, no form-interaction or UI-state (loading/empty/error/disabled) tests. | UI correctness depends on 9 browser smoke tests. |
| Medium | **Browser E2E is shallow.** 9 tests cover page loads/visibility, stock overview columns, and print popup; no multi-step UI workflow (create PO → receive → deliver → invoice → post), no cross-tenant browser checks, no keyboard/focus/contrast checks. | UI regression risk for pilot users. |
| Medium | **No API↔web contract test.** `apps/web/src/api/types.ts` (668 lines) is manually maintained alongside the Drizzle schema; no generated client or drift check. | Response-shape drift can pass API tests but break the UI. |
| Medium | **No security-focused test set.** No tests for session expiry/revocation, rate limiting, password policy, 2FA, CSRF, or tenant bypass via nested resources beyond existing API cases. | Pilot hardening unmeasured. |
| Medium | **No HTTP-level concurrency/load tests.** Concurrency is covered only in integration tests (reservations, numbering); no load/performance suite. | Pilot scalability unknown. |
| Low | No mutation testing, visual-regression tests, or migration rollback tests. | Marginal for demo; relevant later. |
| Low | Playwright tests share the seeded demo database; `fullyParallel: false`, `workers: 1`, `retries: 0`, no per-test isolation. | Order dependence risk if suite grows. |

## 3. User-acceptance evidence

**Strength:** `product-specs.md` §29 defines an 11-step coherent business cycle; `acceptance-walkthrough.md` maps E2E-01…E2E-12 and marks all Pass, backed by automated suites. The seeded demo makes the cycle reproducible.

| Priority | Gap | Impact |
| -------- | --- | ------ |
| High | **Walkthrough is stale.** Header says 220 tests / 3 browser tests; "Branches remain deferred"; statutory, cash flow, and multi-currency "out of P0". All are inaccurate now. | Reviewers cannot trust the acceptance record. |
| High | **No explicit §29 mapping or sign-off.** The walkthrough maps E2E-01…12, not §29 items 1…11; no reviewer name, date, or pass/fail per product acceptance statement. | No audit trail of user acceptance. |
| Medium | **Demo walkthrough is high-level.** README gives 5 steps and no expected results/screenshots; no UAT checklist for pilot users. | Self-service onboarding is weak. |
| Medium | **Known limitations absent from walkthrough.** Statutory draft-only, treasury deferred, foreign-currency allocations rejected, browser-print-only PDF, branch scoping model. | Acceptance could be claimed over unstated limits. |
| Medium | **No documented demo reset/rebuild procedure** beyond re-running seed (idempotent by organization). | Pilot data cleanup is ad hoc. |
| Low | No accessibility/UX acceptance verification (keyboard nav, visible focus, labels, contrast) despite UI rules in `AGENTS.md`. | UX acceptance not evidenced. |

## 4. Assessment

- **Test hardening:** functionally strong at unit/integration/API levels; hardening maturity is limited by missing coverage metrics, UI/component tests, contract checks, and updated process docs. Estimate ~70% hardened.
- **User acceptance:** the business cycle is implemented and automated, but the acceptance *record* is stale and lacks explicit §29 mapping and sign-off. Estimate ~75% acceptance-ready.

## 5. Recommended next steps (priority order)

1. Refresh `docs/sdd/testing-strategy.md` §7/§4 and `docs/operations/acceptance-walkthrough.md` to current truth (300 tests, 9 browser tests, branches/FX/statutory implemented).
2. Map E2E-01…12 and automated tests explicitly to §29 items 1…11; add reviewer/date/pass-fail and known limitations.
3. Add coverage measurement with a baseline threshold; add API↔web type drift check.
4. Add one true multi-step Playwright workflow through UI forms, plus UI-state assertions.
5. Add a short pilot UAT checklist and demo reset procedure.

No implementation work was performed as part of this audit.
