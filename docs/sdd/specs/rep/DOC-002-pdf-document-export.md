# DOC-002 — PDF document export

> **Module:** rep  
> **Status:** Verified  
> **Priority:** Post-P0 (operational readiness)  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-03  
> **Related:** [`operational-readiness-gaps-audit.md`](../../../audits/operational-readiness-gaps-audit.md)

---

## 1. Summary

Users can export key business documents and reports as PDF files, not only browser print output.

### Scope
**In scope:** server-generated PDF for sales orders, invoices, deliveries, receipts, bills, and finance statements; consistent header/parties/lines/totals; print data parity.
**Out of scope:** custom branded templates per organization, batch archive generation, e-signatures.

## 2. Actors and access

| Actor | Responsibility | Required permission or scope |
| ----- | -------------- | ---------------------------- |
| User | Export PDF | Module view permission |

## 3. Open questions

- **OQ-1:** Exact policy values (retention/tokens/limits) to be confirmed at approval gate. Defaults are stated in the business rules.

## 4. Business rules

| ID | Rule |
| -- | ---- |
| BR-DOC-002-001 | PDF data MUST match the on-screen document. |
| BR-DOC-002-002 | Exports MUST be organization scoped. |
| BR-DOC-002-003 | Export MUST NOT mutate documents. |

## 5. REST API behavior

| Operation | Intent | Important validation |
| --------- | ------ | -------------------- |
| `GET /api/v1/documents/:type/:id/pdf` | Download PDF | View permission |

## 6. Acceptance criteria

- The documented happy path and the important failure cases pass at unit, integration, API, and E2E levels.
- Organization scoping and permissions are enforced server-side.
- No secret, token, or password appears in logs, responses, or audit records except the intended one-time delivery.

## 7. Verification plan (test-first)

Unit: layout/format helpers. Integration: PDF generation with scoped data. API: permissions. Browser: download and open PDF.

## 8. Dependencies

- DOC-001 print views. Keep browser print as fallback.

## 9. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-03 | Accepted stated policy defaults as non-blocking. | User approved at gate. | User |

## 10. Completion record

- **Implemented in:** DOC-002 — PDF document export; see repository modules and migrations.
- **Tests:** unit/integration/API PDF tests; full suite 393 tests pass.
- **Verified date:** 2026-12-03
