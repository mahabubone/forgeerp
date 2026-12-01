# INV-003 — Goods receipt document and stock posting

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §10.5, §11.4, §11.5, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.3, §6.4

---

## 1. Summary

### User problem

Received goods must increase stock through a traceable movement and a document that records what was received, where, and from which source.

### Desired outcome

A warehouse user can create a goods receipt with lines, then post it: on-hand increases and a `purchase_receipt` stock movement is created for each line in one transaction. Posted receipts are immutable.

### Scope

**In scope**

- Goods receipt header: number, warehouse, receipt date, source type/reference, status.
- Lines: product, quantity, accepted and rejected quantities, unit cost, notes.
- Draft → Posted lifecycle; posting creates stock movements and updates balances atomically.
- Receipt detail shows resulting movements.

**Out of scope**

- Purchase-order allocation and remaining-quantity checks (PROC-003).
- Supplier bill matching (PROC-004).
- Quality inspection workflow beyond recording rejected quantity; inspection states are deferred.
- Supplier returns and corrections (later slices).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer | Create and post receipts | `inventory.receive`, `inventory.view` |
| Procurement / Accountant | View receipts | `inventory.view` |

## 3. Preconditions and assumptions

### Preconditions

- Active organization, warehouse (S3), products (S2), stock balances/movement engine (INV-002).

### Assumptions

- Only accepted quantity increases stock; rejected quantity is recorded but does not post.
- Unit cost is required at posting so weighted-average cost can be updated.

### Open questions

- **OQ-INV-003-1:** Are non-PO receipts allowed? Default assumption: yes, with an explicit `sourceType` such as `manual`; PO allocation rules are enforced by PROC-003 when a PO is referenced.
- **OQ-INV-003-2:** Is rejected quantity allowed to equal the full received quantity? Default assumption: yes; no stock movement is posted for a fully rejected line.

## 4. User workflow

### Main flow

1. A warehouse user creates a draft receipt, selects warehouse/date/source, and adds lines.
2. They record received, accepted, and rejected quantities per line with unit cost.
3. The user posts the receipt.
4. For each accepted quantity, the system updates the stock balance and creates a `purchase_receipt` movement with the receipt as source reference.
5. The receipt becomes Posted and can no longer be edited.

### Alternative and failure flows

- **Empty or invalid lines:** posting rejected.
- **Inactive product/warehouse:** rejected.
- **Concurrent posting:** balance updates serialized by the stock engine.
- **Posted receipt edit/delete attempt:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-INV-003-001 | Movement per line | Posting MUST create one stock movement per accepted line in the same transaction as the balance update. |
| BR-INV-003-002 | Accepted only | Rejected quantity MUST NOT increase stock. |
| BR-INV-003-003 | Immutability | A posted receipt MUST NOT be edited or deleted. |
| BR-INV-003-004 | Source traceability | Each movement MUST retain the receipt number and line reference. |
| BR-INV-003-005 | Decimal safety | Quantities and costs MUST use exact decimal values. |
| BR-INV-003-006 | Organization scope | Receipts and movements MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Post | POSTED | Valid lines, accepted quantities, unit costs |
| DRAFT | Cancel | CANCELLED | Not posted |
| POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Goods receipt header and lines; stock balances and stock movements from INV-002; audit records.

### Side effects

- On-hand and weighted-average cost increase for accepted quantities; movement history grows.

### Transaction expectations

- The receipt status change, all balance updates, and all movements MUST succeed or fail together.

## 8. UI behavior

### Entry point

Procurement → Goods Receipts; Warehouse actions.

### Main interface

- Receipt list with status/date/warehouse filters; detail with lines, received/accepted/rejected quantities, and linked movements.
- Form with line editor and unit cost fields; post action with consequence confirmation.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Do not show success before the API confirms the posting.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/goods-receipts` | List receipts | Scoped; filters |
| `POST /api/v1/goods-receipts` | Create draft | Valid lines |
| `GET /api/v1/goods-receipts/:id` | Detail | Includes lines and linked movements |
| `PATCH /api/v1/goods-receipts/:id` | Edit draft | Rejected when posted |
| `POST /api/v1/goods-receipts/:id/post` | Post receipt | Atomic movements; `inventory.receive` |

No DELETE endpoint for posted receipts.

## 10. Acceptance criteria

### AC-INV-003-001 — Posting increases stock and creates movements

```gherkin
Scenario: Post a receipt with accepted and rejected quantities
  Given a draft receipt with 10 received, 8 accepted, 2 rejected at unit cost 50
  When the user posts the receipt
  Then on-hand increases by 8
  And a purchase_receipt movement of 8 references the receipt
  And the rejected 2 create no movement
```

### AC-INV-003-002 — Immutability

```gherkin
Scenario: Edit a posted receipt
  Given a POSTED receipt
  When an update request is sent
  Then the backend rejects it
  And the receipt and movements are unchanged
```

### AC-INV-003-003 — Atomicity

```gherkin
Scenario: Posting fails midway
  Given a receipt with one valid and one invalid line
  When posting is attempted
  Then no balance or movement is created
  And the receipt remains DRAFT
```

## 11. Dependencies and related features

- INV-002 stock engine; S2 products/units; S3 warehouses; PROC-003 PO allocation; PROC-004 bill matching.

## 12. Non-functional considerations

- Receipt numbers MUST be unique and concurrency-safe within the organization.

## 13. Verification plan (test-first)

1. **Unit first:** accepted/rejected quantity rules, line totals, posting preconditions.
2. **Integration:** atomic posting, movement creation, weighted-average update, immutability, org scoping, and reconciliation after posting.
3. **API:** validation, `inventory.receive` permission, 400/403/409 responses, and no posting side effects on failure.
4. **E2E:** create receipt → post → stock increases → ledger shows source-linked movement → reconciliation stays zero.

## 14. Implementation notes

- Reuse the INV-002 transaction pattern; do not duplicate balance update logic.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-INV-003-1 and -2 defaults: non-PO receipts are allowed with an explicit source type; fully rejected lines post no movement. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` goods receipt document and atomic stock posting via the INV-002 engine; `apps/web` Goods Receipts page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: posted receipt increases stock, rejected quantity creates no movement, over-receipt rejected, and ledger source reference recorded.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
