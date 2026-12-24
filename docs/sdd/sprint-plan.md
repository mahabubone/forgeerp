# ForgeERP — Sprint and Implementation Plan

> **Document:** Major implementation plan (SDD input)  
> **Status:** Complete — S1–S8 Verified after progressive TDD  
> **Version:** 1.1  
> **Created:** 30 November 2026  
> **Updated:** 30 November 2026  
> **Related:** [`../product-specs.md`](../product-specs.md) §24, [`../product-blueprint.md`](../product-blueprint.md) §13.1, [`spec-index.md`](./spec-index.md), [`workflow.md`](./workflow.md)

### Revision log

| Version | Date | Change |
| ------- | ---- | ------ |
| 1.0 | 30 November 2026 | Initial 8-sprint plan derived from the release plan. |
| 1.1 | 30 November 2026 | Added explicit dependencies, per-sprint scope and exclusions, a complete spec-ID mapping with in-sprint order, and a clearer status/consent record. Awaiting user confirmation. |

---

## 1. Purpose

This document is the **major implementation plan** for ForgeERP. It turns the release plan into SDD-first, reviewable slices so the user can confirm the plan before any code is written.

This plan does **not** authorize implementation by itself. Every sprint requires its own confirmation and consent as described in §2 and recorded in §8.

> **Portfolio Program exception (2026-12-24):** The owner's explicit instruction to execute the named Portfolio Makeover, Completion & Public Showcase program in [`../portfolio/MAKEOVER-AND-SHIP-PLAN.md`](../portfolio/MAKEOVER-AND-SHIP-PLAN.md) authorizes that bounded program as one execution unit under the narrow exception recorded in `AGENTS.md` rule 9. It does not retroactively alter S1–S8 consent records, authorize new ERP scope, or waive owner approval for public ingress, production secrets or destructive operations.

## 2. Mandatory confirmation and consent gate

No implementation work may begin for a sprint until **all** of the following are true:

- [ ] This sprint plan and the sprint entry are reviewed and **confirmed** by the user.
- [ ] Every feature spec required by the sprint is written under `docs/sdd/specs/` and **explicitly approved** by the user. Draft is not approval.
- [ ] Open questions in those specs are resolved, or explicitly accepted as non-blocking.
- [ ] The user gives **explicit consent to implement that sprint**, recorded in §8.

Consent rules:

- Consent is **slice-scoped**. It covers only the sprint and specs named in the consent record.
- Consent for Sprint N does **not** authorize Sprint N+1, added features, scope expansion, or materially different business behavior.
- Report verification results before requesting consent for the next sprint.
- If implementation exposes a material requirement gap, stop. Use `change-proposal-template.md`, obtain fresh confirmation and consent, then continue.

Apply the same gate to individual features implemented outside a numbered sprint.

## 3. Dependency chain

Each sprint builds on confirmed behavior from earlier sprints. Do not reorder without re-checking the prerequisites.

```text
S1 (org context + access)
  └── S2 (catalog + partners)
        └── S3 (warehouses + stock ledger + reservation)
              ├── S4 (procurement + receiving + supplier bill)
              │     └── S7 (finance settlement + posting + reports)
              ├── S5 (BOM + work orders + production)
              │     └── S6 (sales orders + reservation + delivery)
              │           └── S7
              └── S8 (dashboards, audit, notifications, demo)  [depends on S4–S7]
```

Rationale:

- S2 needs organization context and permissions from S1.
- S3 needs products/units from S2 and warehouses from S1/S2.
- S4 needs stock ledger and warehouses from S3; suppliers/products from S2.
- S5 needs raw-material stock from S3/S4 and finished products from S2.
- S6 needs finished-goods stock from S5 and reservation from S3.
- S7 needs purchase documents from S4 and sales documents from S6.
- S8 reports on posted records produced by S4–S7.

## 4. Sprint sequence and spec mapping

| Sprint | Release | Business outcome / slice | Depends on | Feature specs (implementation order) | Status |
| ------ | ------- | ------------------------ | ---------- | ------------------------------------ | ------ |
| S1 | R0 | Application shell, organization profile and active context, login/session, membership, roles and permissions. | — | ORG-001 → AUTH-001 → AUTH-002 → AUTH-003 | Verified |
| S2 | R0 | Product categories, units of measure, products, customers and suppliers. | S1 | CAT-002 → CAT-001 → CAT-003 → BP-001 → BP-002 | Verified |
| S3 | R1 | Warehouses and locations, stock balances and movement history, reservation and release. | S1, S2 | INV-001 → INV-002 → INV-005 | Verified |
| S4 | R1 | Purchase requisition/order, goods receipt, goods issue, supplier bill and matching. Receiving updates stock. | S2, S3 | PROC-001 → PROC-002 → PROC-003 → INV-003 → INV-004 → PROC-004 | Verified |
| S5 | R2 | BOM management, work orders, material issue/consumption, production output and basic costing. | S2, S3, S4 | MFG-001 → MFG-002 → MFG-003 → MFG-004 | Verified |
| S6 | R3 | Quotations, sales orders, stock reservation, delivery and fulfillment. | S2, S3, S5 | SALES-001 → SALES-002 → SALES-003 → SALES-004 | Verified |
| S7 | R3 | Sales invoices and receipts, chart of accounts, journals, posting, ledger, trial balance, basic statements, supplier payments. | S4, S6 | FIN-001 → FIN-002 → SALES-005 → FIN-003 → FIN-004 → FIN-005 → FIN-006 | Verified |
| S8 | R4 | Operational dashboards, reports, audit history, in-app notifications, demo data and documentation. | S4, S5, S6, S7 | REP-001 → AUDIT-001 → NOTIF-001 | Verified |

Notes:

- ORG-002 (legal entity and branch setup) was subsequently implemented and **Verified**; see `specs/org/ORG-002-branches.md`.
- Configuration such as document numbering, fiscal periods, tax and payment terms is delivered inside the slice that first needs it. Create a standalone spec if it becomes substantial.
- Preserve spec IDs once referenced by code, tests, or documentation. Retire rather than reuse an ID.

## 5. Per-sprint detail

### S1 — Foundation and access

- **In scope:** workspace and application shell, organization profile, active organization context, user login/session, organization membership and invitations, roles and permissions.
- **Out of scope:** legal entities and branches (ORG-002), product catalog, financial configuration, business documents.
- **Specs:** ORG-001, AUTH-001, AUTH-002, AUTH-003.
- **Exit outcome:** a demo organization can be created; users can sign in, select the active organization, and be limited by role permissions. Tenant isolation is enforced server-side.

### S2 — Catalog and business partners

- **In scope:** units of measure and conversions, categories, products with SKU/type/status, customers and suppliers.
- **Out of scope:** stock balances, purchasing and sales documents, BOMs.
- **Specs:** CAT-002, CAT-001, CAT-003, BP-001, BP-002.
- **Exit outcome:** master data is available and scoped to the active organization.

### S3 — Inventory foundation

- **In scope:** warehouses and locations, stock balances and movement ledger, reservation and release, on-hand/reserved/available distinction.
- **Out of scope:** purchase receipts, production issues, sales deliveries (added in later sprints).
- **Specs:** INV-001, INV-002, INV-005.
- **Exit outcome:** stock can be inspected and traced to movements; reservations can be placed and released safely.

### S4 — Procurement and receiving

- **In scope:** requisition, purchase order, partial goods receipt, goods issue, supplier bill and basic matching.
- **Out of scope:** supplier payment settlement (S7), production consumption (S5), quality inspection workflow.
- **Specs:** PROC-001, PROC-002, PROC-003, INV-003, INV-004, PROC-004.
- **Exit outcome:** a purchase cycle creates traceable stock movements and supplier obligations.

### S5 — Manufacturing

- **In scope:** BOM and revisions, work orders, material requirements and availability, issue/consumption, scrap, output, basic costing.
- **Out of scope:** advanced routing, capacity planning, labor/overhead costing unless confirmed.
- **Specs:** MFG-001, MFG-002, MFG-003, MFG-004.
- **Exit outcome:** finished goods are produced from raw materials with traceable quantities and cost.

### S6 — Sales fulfillment

- **In scope:** quotations, sales orders, stock reservation, partial/complete delivery, outstanding quantities.
- **Out of scope:** invoicing and receipts (S7), credit notes and returns.
- **Specs:** SALES-001, SALES-002, SALES-003, SALES-004.
- **Exit outcome:** customer demand is converted into fulfilled deliveries with reserved and delivered quantities visible.

### S7 — Finance and settlement

- **In scope:** sales invoices, customer receipts, supplier payments, chart of accounts, journal entries and posting, reversals, ledger, trial balance, basic P&L and balance sheet.
- **Out of scope:** statutory tax filing, bank feeds, cash-flow reporting unless classification is reliable.
- **Specs:** FIN-001, FIN-002, SALES-005, FIN-003, FIN-004, FIN-005, FIN-006.
- **Exit outcome:** posted operational transactions produce balanced, immutable journal entries and reconcilable reports.

### S8 — Reporting and portfolio readiness

- **In scope:** dashboards, operational and finance reports, audit history, in-app notifications, demo seed data, user documentation, backup/restore verification.
- **Out of scope:** CRM, HRM/payroll, advanced supply chain, asset management.
- **Specs:** REP-001, AUDIT-001, NOTIF-001.
- **Exit outcome:** a reviewer can run the complete demo and trace records end to end.

## 6. What triggers a fresh gate

Return to the confirmation and consent gate if any of the following changes:

- Product scope, business rules, or acceptance criteria.
- Document lifecycle states or permitted actions.
- Permissions or organization scoping.
- Inventory, financial, or audit side effects.
- Data structure or API contracts that affect behavior.
- The set of features included in a sprint or their dependency order.

A minor clarification that does not change behavior may be recorded in the spec decision log, but it must be reported to the user.

## 7. Verification before the next sprint

Before requesting consent for Sprint N+1, report:

- Acceptance criteria checked for every spec in Sprint N, including failure cases.
- Progressive TDD suites required by [`testing-strategy.md`](./testing-strategy.md) — unit, integration, API, and E2E — written first and passing, with the commands actually run and their results recorded.
- Type checks, lint, and builds run, or a clear reason why not.
- Known limitations or follow-up work.

### S1 verification record (2026-11-30)

- `pnpm typecheck`: passed for api, web, and ui.
- `pnpm test`: 21 tests passed (9 API, 12 web).
- `pnpm build`: passed for api, web, and ui (Turbo warns that ui has no build output because it is consumed as source).
- Database: local PostgreSQL 16 via `docker compose`, migration `0000_premium_joshua_kane.sql` applied and reviewed, seed completed.
- Manual API acceptance checks passed: login/logout, generic auth failure, unauthenticated rejection, organization create/activate/duplicate rejection, active-context enforcement, member and role listing, permission denials for Warehouse and Management Viewer, unknown-permission rejection, self-deactivation rejection.
- Web build and `/api` proxy verified over HTTP. Browser E2E was not available in this environment.
- Follow-up: browser-level E2E when a browser test runner is available; the API-level E2E workflow now covers S1 and S2 together.

### S2 verification record (2026-11-30)

- `pnpm typecheck`: passed for api, web, and ui.
- `pnpm test`: 41 tests passed (16 API, 25 web).
- `pnpm build`: passed; web production bundle built. Turbo still warns that ui has no build output.
- Database: migration `0001_lethal_kabuki.sql` reviewed and applied; seed refreshed so starter roles include catalog, partner, and bank permissions.
- Manual API checks passed: unit create and duplicate 409; decimal factor rejected 400; conversion create/list; category create and duplicate 409; product create with org currency/decimal price and duplicate SKU 409; filtered product list; tracking update with an explicit override→base conversion and rejection when missing; Service tracking rejected 400; customer create and credit field projection by permission; supplier create, bank field projection, and bank-write denial 403; Warehouse product-create denial 403.
- A Drizzle-wrapped unique-violation bug was found and fixed (`isUniqueViolation` now inspects `error.cause`) with a regression unit test.
- UI conversion availability was aligned to the backend's directional-only rule.
- Follow-up: browser-level E2E when a browser test runner is available; the API-level E2E workflow now covers S1 and S2 together.

### Progressive TDD backfill (2026-11-30)

Following [`testing-strategy.md`](./testing-strategy.md), all required levels were added and run before any Sprint 3 work:

- `pnpm test:unit` — 19 API + 25 web tests passed (business rules, DTO validation, permissions, decimals, client errors).
- `pnpm test:integration` — 8 tests passed against the dedicated `forgerp_test` database: tenant isolation, active-organization enforcement, membership uniqueness, exact decimal storage, duplicate SKU/code rejection, directional conversions, tracking rules, and sensitive-field projection.
- `pnpm test:api` — 7 tests passed against an in-process Nest app: authentication, generic credential errors, permission sets, 400/401/403/409 behavior, and boundary validation.
- `pnpm test:e2e` — 2 workflow tests passed: organization setup through catalog and partner master data, plus permission and session enforcement.
- `pnpm test:all` — all 61 tests passed. `pnpm typecheck` and `pnpm build` also passed.
- Test infrastructure: dedicated test database created by `pnpm --filter @forgerp/api test:db:prepare`; level-specific Vitest configs with SWC decorator metadata and test data reset between tests.
- All nine S1/S2 specs are now `Verified`. Browser E2E remains a follow-up; the E2E level currently runs API workflows in-process.

No new product scope or business rules were introduced by this backfill.

### S3 verification record (2026-11-30)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** decimal BigInt helpers (available, add, subtract, weighted average, positive-decimal validation) — 6 API tests; frontend inventory helpers and permission filtering — 19 new web tests.
- **Integration:** 5 new tests covering warehouse/location uniqueness and org scoping, atomic opening-balance posting with exact decimal storage and reconciliation, negative-quantity rejection, and reservation reserve/release/oversell/idempotency/concurrency. Total integration suite: 13 passed.
- **API:** 3 new tests covering warehouse validation/permissions, opening balance and immutable ledger, and reservation idempotency/release. Total API suite: 10 passed.
- **E2E:** 1 new workflow test tracing warehouse → location → opening balance → stock overview → reservation → release → ledger → reconciliation. Total E2E suite: 3 passed.
- `pnpm test:all` — 95 tests passed (25 API unit, 44 web unit, 13 integration, 10 API, 3 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0002_illegal_harpoon.sql` reviewed and applied to both test and development databases; demo seed now creates Raw Materials and Finished Goods warehouses.
- All three S3 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.

### S4 verification record (2026-11-30)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** procurement decimal/total/remaining/variance/movement-purpose helpers — 5 API tests; frontend procurement helpers — 6 web tests.
- **Integration:** 7 new tests covering PO numbering and state transitions, requisition conversion idempotency, partial receipts and remaining quantities, over-receipt rejection, rejected-quantity stock exclusion, goods issue availability, bill variance/acknowledgement/payable, and organization scoping. Total integration suite: 20 passed.
- **API:** 5 new tests covering permissions, explicit transitions, requisition conversion, partial receipt and over-receipt, issue availability, and bill matching/posting. Total API suite: 15 passed.
- **E2E:** 1 new workflow test tracing requisition → order → receipt → stock → bill → payable → issue → ledger. Total E2E suite: 4 passed.
- `pnpm test:all` — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0003_broken_scream.sql` reviewed and applied to test and development databases.
- All six S4 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.

### S5 verification record (2026-11-30)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** manufacturing requirement/output/cost helpers — 5 API tests; frontend manufacturing helpers — 4 web tests.
- **Integration:** 5 new tests covering BOM activation/immutability/one-active revision, work-order requirement snapshots and release, shortage acknowledgement, material issue/consumption/scrap with stock effects, and partial/full output with cost and close. Total integration suite: 25 passed.
- **API:** 4 new tests covering BOM permissions, work-order release/start, material issue/consumption, output cap, cost, and close. Total API suite: 19 passed.
- **E2E:** 1 new workflow test tracing BOM → work order → release → start → issue → consumption/scrap → partial/full output → cost → close → ledger. Total E2E suite: 5 passed.
- `pnpm test:all` — 138 tests passed (35 API unit, 54 web unit, 25 integration, 19 API, 5 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0004_outgoing_sir_ram.sql` reviewed and applied to test and development databases.
- All four S5 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.

### S6 verification record (2026-11-30)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** sales line/remaining/delivery/reservation helpers — 4 API tests; frontend sales helpers — 4 web tests.
- **Integration:** 5 new tests covering quotation conversion/idempotency, confirmation reservation and cancellation release, insufficient-stock rejection, partial/full deliveries with over-delivery rejection, and organization scoping. Total integration suite: 30 passed.
- **API:** 3 new tests covering quotation permissions/conversion, order confirm/cancel with stock effects, and partial/full delivery with over-delivery rejection. Total API suite: 22 passed.
- **E2E:** 1 new workflow test tracing quotation → order → confirm/reserve → partial delivery → full delivery → fulfilled → close → ledger. Total E2E suite: 6 passed.
- `pnpm test:all` — 155 tests passed (39 API unit, 58 web unit, 30 integration, 22 API, 6 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0005_hard_sprite.sql` reviewed and applied to test and development databases.
- All four S6 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.
- Fixes during integration: confirmation now increments reserved stock; deliveries consume reservation-covered stock via an explicit engine flag; delivery caps are enforced at draft creation.

### S7 verification record (2026-12-01)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** finance balance/allocation/aging/report helpers — 7 API tests; frontend finance helpers — 4 web tests.
- **Integration:** 4 new tests covering journal posting/reversal/closed-period rejection, invoice and receipt posting with journals, supplier payment allocation, and reconciled ledger/trial balance/statements/valuation. Total integration suite: 34 passed.
- **API:** 5 new tests covering balances and postings, permissions, journal immutability, AR/AP derivation, and reports. Total API suite: 27 passed.
- **E2E:** 1 new workflow test tracing journal → post/reverse → delivery → invoice → receipt → receivables → supplier payment → statements. Total E2E suite: 7 passed.
- `pnpm test:all` — 176 tests passed (46 API unit, 62 web unit, 34 integration, 27 API, 7 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0006_mysterious_donald_blake.sql` reviewed and applied to test and development databases. Seed now creates a starter chart of accounts, a November period, and finance settings.
- All seven S7 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.
- Fixes during integration: unbalanced drafts are allowed but posting rejects them; reversal lines are valued correctly; report aggregation uses signed decimal arithmetic.

### S8 verification record (2026-12-01)

Tests were written first at each level, run RED, then implemented to GREEN:

- **Unit first:** reporting/notification/audit display helpers — 4 API tests; frontend reporting helpers — 3 web tests.
- **Integration:** 4 new tests covering dashboard KPIs and empty periods, scoped CSV export, audit entity/organization queries, and notification create/filter/read with user scoping. Total integration suite: 38 passed.
- **API:** 4 new tests covering dashboard scoping, CSV export, audit.view enforcement, and notification events from a sales-order submit. Total API suite: 31 passed.
- **E2E:** 1 new workflow test tracing dashboard → CSV → sales-order submit → notification → audit history. Total E2E suite: 8 passed.
- `pnpm test:all` — 192 tests passed (50 API unit, 65 web unit, 38 integration, 31 API, 8 E2E). `pnpm typecheck` and `pnpm build` passed.
- Migration `0007_long_snowbird.sql` reviewed and applied to test and development databases. Demo seed now creates a coherent Northstar Furniture Works cycle: materials → PO/receipt → BOM/work order → issue/output → sales order/delivery → invoice → receipt → journals.
- All three S8 specs are `Verified`. Browser E2E is still unavailable; the E2E level runs API workflows in-process.
- The full P0 release scope (S1–S8) is now implemented and verified at the automated test levels available in this environment.

## 8. Consent record

| Sprint | Plan confirmed | Specs approved | Consent to implement | Date | Notes |
| ------ | -------------- | -------------- | -------------------- | ---- | ----- |
| S1 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed plan v1.1, approved all four specs, accepted open-question defaults as non-blocking, and consented to implement S1 only. Implemented; verification in §7 |
| S2 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S2 slice, approved all five specs, accepted open-question defaults as non-blocking, and consented to implement S2 only. Implemented; verification in §7 |
| S3 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S3 slice, approved all three specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S3 only. Implemented and Verified; record in §7 |
| S4 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S4 slice, approved all six specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S4 only. Implemented and Verified; record in §7 |
| S5 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S5 slice, approved all four specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S5 only. Implemented and Verified; record in §7 |
| S6 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S6 slice, approved all four specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S6 only. Implemented and Verified; record in §7 |
| S7 | Confirmed | Approved | Granted | 2026-11-30 | User confirmed S7 slice, approved all seven specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S7 only. Implemented and Verified; record in §7 |
| S8 | Confirmed | Approved | Granted | 2026-12-01 | User confirmed S8 slice, approved all three specs, accepted open-question defaults as non-blocking, and consented to test-first implementation of S8 only. Implemented and Verified; record in §7 |

All sprint rows in §8 are `Confirmed/Approved/Granted`; this historical statement applied during S1 and is superseded by §8.
