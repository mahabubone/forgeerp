# REP-001 — Operational dashboards, reports, and demo data

> **Module:** Reporting  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Updated:** 2026-12-01  
> **Related product requirements:** `docs/product-specs.md` §14, §25, §29  
> **Related blueprint sections:** `docs/product-blueprint.md` §10, §14

---

## 1. Summary

### User problem

Users need a role-aware starting point that shows what needs attention and links to the records behind each number, plus a coherent demo dataset for reviewers.

### Desired outcome

An Overview page shows reliable, scoped KPIs and exception lists with drill-down links. Existing tabular reports gain date/currency labels and CSV export. A seeded demo organization demonstrates the full business cycle.

### Scope

**In scope**

- Overview dashboard: sales and purchase value for a period, outstanding AR/AP, inventory valuation, open sales/purchase orders, active work orders, low-stock count, pending approvals.
- Operational exception lists by role: orders awaiting confirmation/delivery, requisitions awaiting approval, orders awaiting receipt, low stock, work-order shortages, unposted journals, period status.
- Every KPI has a definition, period, scope, and link to contributing records.
- CSV export for suitable tabular report views.
- Demo seed data expansion: raw materials, finished products, suppliers, customers, BOMs, work orders, purchase/sales documents, invoices, payments, journals.
- README walkthrough documenting how to access and use the demo.

**Out of scope**

- Decorative charts without a defined source.
- PDF export, scheduled reports, and email delivery.
- Cash Flow reporting and advanced analytics.
- New finance or inventory calculations; reuse the S7/S3 report services.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| All authenticated users | View role-aware overview and permitted exceptions | Their existing module view permissions |
| Administrator | Seed/reset demo data via documented script | Local environment only |

## 3. Preconditions and assumptions

### Preconditions

- Posted finance records (S7), stock balances (S3), sales/procurement/manufacturing documents (S4–S6).

### Assumptions

- Dashboard KPIs are calculated from existing services, not new aggregations over raw tables where a service already exists.
- Incoming stock remains informational; it is not included in on-hand or available stock.
- Empty data is displayed as zero or an explicit empty state.

### Open questions

- **OQ-REP-001-1:** Are dashboard KPIs cached? Default assumption: no caching in P0; queries run per request.
- **OQ-REP-001-2:** Is CSV export available for every report? Default assumption: only tabular reports with a stable shape.

## 4. User workflow

### Main flow

1. A user opens Overview for a selected period.
2. The system shows permitted KPIs with period/scope labels and drill-down links.
3. The user opens an exception list (e.g., low stock) and navigates to the source document.
4. From a report view, the user exports the visible table to CSV.

### Alternative and failure flows

- **No data:** zero values and explicit empty states, no calculation errors.
- **Unauthorized KPI:** omitted from the user's view.
- **Export failure:** clear error; no partial file implied as success.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-REP-001-001 | Defined metrics | Every KPI MUST show its definition, period, and scope. |
| BR-REP-001-002 | Scoped data | Dashboard and report data MUST respect organization and user permissions. |
| BR-REP-001-003 | Source-linked | KPI totals MUST link to the records contributing to them. |
| BR-REP-001-004 | No fake numbers | A KPI MUST NOT be displayed if its source calculation is unreliable. |
| BR-REP-001-005 | Posted figures | Financial KPIs MUST derive from posted records. |
| BR-REP-001-006 | Empty handling | Missing data MUST display zero or an explicit empty state. |

## 6. Lifecycle and status transitions

Read-only views; no document lifecycle.

## 7. Data and business impact

### Records involved

- Posted journals, stock balances, reservations, orders, deliveries, invoices, work orders, accounts.

### Side effects

- None; demo seeding writes fictional records only in local/dev environments.

### Transaction expectations

- Demo seeding MUST be idempotent and atomic per logical group.

## 8. UI behavior

### Entry point

Overview (default landing page) and existing report pages.

### Main interface

- KPI cards with labels and drill-down links; exception lists with status and counts.
- Period filter; report filter bar with currency/unit labels.
- CSV export button on tabular reports.

### UI states and feedback

- Loading, empty, error, and no-results states.
- Data-dense layout; no decorative metrics.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/dashboard/overview` | KPI summary | Period filter; scoped |
| `GET /api/v1/dashboard/exceptions` | Role-aware exception lists | Scoped |
| `GET /api/v1/reports/sales?format=csv` | Sales tabular report | CSV response |
| `GET /api/v1/reports/stock?format=csv` | Stock tabular report | CSV response |

## 10. Acceptance criteria

### AC-REP-001-001 — Defined KPIs

```gherkin
Scenario: View overview
  Given posted sales and finance records for a period
  When a user opens Overview
  Then each KPI shows its period and definition
  And each KPI links to its contributing records
```

### AC-REP-001-002 — Empty state

```gherkin
Scenario: No data in period
  Given no records for the selected period
  When Overview is opened
  Then KPIs show zero or an explicit empty state
  And no calculation error is displayed
```

### AC-REP-001-003 — Scoped export

```gherkin
Scenario: Export a report
  Given a user with restricted organization scope
  When they export a report to CSV
  Then the file contains only records they are permitted to view
```

### AC-REP-001-004 — Demo walkthrough

```gherkin
Scenario: Seeded demo
  Given the demo seed script has run
  When a reviewer logs in as the demo administrator
  Then they can follow purchase → receive → produce → sell → invoice → pay using seeded records
```

## 11. Dependencies and related features

- S1–S7 modules; AUDIT-001 and NOTIF-001 for history/notifications links.

## 12. Non-functional considerations

- Queries MUST be scoped and bounded; exports MUST stream or paginate for large datasets.

## 13. Verification plan (test-first)

1. **Unit first:** KPI definitions, empty-state formatting, CSV escaping.
2. **Integration:** scoped aggregation, drill-down references, org isolation, seeded demo idempotency.
3. **API:** validation, permissions, CSV response shape.
4. **E2E:** overview → drill-down → report export → seeded demo workflow.

## 14. Implementation notes

- Reuse S7 finance report services and S3 stock overview; do not duplicate calculations.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-12-01 | Accepted OQ-REP-001-1 and -2: no dashboard caching and CSV only for stable tabular reports. | User accepted stated defaults at the S8 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 8 — `apps/api` dashboard KPIs/exceptions, CSV exports, and expanded demo seed; `apps/web` Overview, Reports export, Notifications and Audit pages.
- **Tests:** `pnpm test:all` on 2026-12-01 — 192 tests passed (50 API unit, 65 web unit, 38 integration, 31 API, 8 E2E). Manual checks: defined KPIs with period/scope, empty states, scoped CSV, and seeded full business cycle.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-12-01
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the reporting workflow. Email/push, scheduled digests, PDF export, and notification preferences remain deferred.