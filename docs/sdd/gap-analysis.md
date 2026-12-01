# ForgeERP — P0 Gap Analysis

> **Status:** Complete — selected gaps closed and verified  
> **Date:** 2026-12-01  
> **Basis:** `docs/product-specs.md` §5–§19, §22–§23, §29; `docs/product-blueprint.md`; current implementation and test suites.

## 1. Summary

Sprints 1–8 are implemented and verified at the automated test levels available. The audit below separates **missing P0 behavior** from **approved deferrals** and **hardening gaps**. No further implementation starts without confirmation.

## 2. Missing P0 behavior

| ID | Gap | P0 requirement | Impact | Recommendation |
| -- | --- | -------------- | ------ | -------------- |
| G-01 | Inventory transfers | §5.1/§11.2 | Stock cannot move between warehouses | Close in a dedicated slice |
| G-02 | Stock adjustments | §5.1/§11.2 | No authorized correction path except counts | Close |
| G-03 | Basic stock counts | §5.1/§11.2 | No variance workflow | Close |
| G-04 | Incoming quantity | §11.3 | Always `0`; open PO supply not shown | Close with PO data |
| G-05 | Reorder/low-stock notifications | §15.2 | Only approval notifications exist | Close |
| G-06 | Notification triggers | §15.2 | Overdue, shortage, reversal events not wired | Close |
| G-07 | Shell unread count | §6.10/§4.3 | Notifications page exists, no bell badge | Close |
| G-08 | Document activity panels | §5.3/§15.1 | Audit list exists, not embedded per document | Close |
| G-09 | Payment terms configuration | §7.3 | Free-text only | Close |
| G-10 | Tax rates/codes configuration | §7.3 | JSON settings only, no UI | Close |
| G-11 | Document numbering configuration | §7.3/§19 | Prefixes hard-coded | Close |
| G-12 | Branches | §7.1 | Only warehouses; ORG-002 deferred | Confirm deferral or close |
| G-13 | Cash/bank account records | §13.2 | Only `cashBank` flag | Close |
| G-14 | Print-friendly document views | §14.4 | Not implemented | Close |
| G-15 | Backup/restore execution | §22.1 | Documented, not executed | Verify |
| G-16 | Broader browser E2E | Hardening H1 | Login/notifications only | Expand |

## 3. Approved deferrals (no action)

Credit notes, customer/supplier returns, multi-currency, payroll/statutory filings, cash flow, bank feeds, advanced supply chain, CRM, HRM, fixed assets, MES/IoT, barcode scanning, offline sync, invoicing before delivery, labor/overhead costing, output tolerance, and general low-code/workflow builders.

## 4. Documentation gaps

- README currently says “complete P0 scope”; it should either close G-01–G-14 or state the explicit exceptions.
- `product-specs.md` §26.3 decisions remain open; each should be recorded when its module is specified.

## 5. Consent record

| Decision | Scope | Consent | Date | Notes |
| -------- | ----- | ------- | ---- | ----- |
| GC1–GC5 | Confirmed | Approved | Granted | 2026-12-01 | G-01–G-11, G-13–G-16 closed; G-12 branches deferred |