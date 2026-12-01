# DOC-001 — Document print and PDF output

> **Module:** Reporting / Platform  
> **Status:** Verified  
> **Priority:** Post-P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-12-01  
> **Related:** `docs/product-specs.md` §14.4, §22

---

## 1. Summary

### User problem

Key business documents (orders, receipts, invoices, credit notes) can be viewed on screen and printed via browser print CSS, but there is no consistent, print-optimized document layout or server-generated PDF.

### Desired outcome

A user can open a print-optimized view of a document and print or save it as PDF with a consistent layout (header, parties, lines, totals, notes).

### Scope

**In scope**

- Print-optimized document route/layout for: sales order, delivery, goods receipt, sales invoice, credit note, supplier bill.
- Consistent header (document number, dates, organization), party block, line table, totals, and notes.
- Print CSS that hides navigation and action controls.
- Browser "Save as PDF" via print (no server PDF dependency).

**Out of scope**

- Server-side PDF generation and storage.
- Custom branded templates per organization.
- Batch document export.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Any permitted viewer | View/print a document | Module view permission |
| System | Render consistent layout | Server-side data only |

## 3. Preconditions and assumptions

- The document exists and the user may view it (organization scoped).
- Print uses the browser's print/save-as-PDF; no new dependency.

### Open questions

- **OQ-1:** Server PDF vs browser print? Default: browser print/save-as-PDF.
- **OQ-2:** Which documents first? Default: the six listed above.

## 4. User workflow

1. From a document detail, the user chooses "Print".
2. A print-optimized view opens with the document layout.
3. The user prints or saves as PDF.

### Alternative and failure flows

- **No permission:** document not accessible.
- **Missing data:** layout shows available data with clear placeholders.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-DOC-001-001 | Same data | Print view MUST show the same business data as the screen. |
| BR-DOC-001-002 | Org scope | Print data MUST be organization scoped. |
| BR-DOC-001-003 | No mutation | Printing MUST NOT change document state. |
| BR-DOC-001-004 | Consistent layout | All documents MUST share header/parties/lines/totals structure. |

## 6. Acceptance criteria

- Print view of an order shows header, parties, lines, totals.
- Print CSS hides nav/actions.
- Saving as PDF produces the same content.

## 7. Verification plan (test-first)

- Unit: print label/format helpers.
- Frontend: print view renders for each document type.
- E2E/Playwright: open print view and assert key fields.

## 8. Decision log

| Date | Decision | Approved by |
| ---- | -------- | ----------- |
| 2026-12-01 | Accepted stated open-question defaults as non-blocking. | User approved at the gate. | User |

## 9. Completion record

- **Implemented in:** R1 — `apps/web` (print route `/print`, PrintDocumentPage, PrintButton) and `apps/api` (credit-notes read API).
- **Tests:** Playwright print test + typecheck/build. Full suite 253 tests + 4 browser tests pass.
- **Verified date:** 2026-12-01