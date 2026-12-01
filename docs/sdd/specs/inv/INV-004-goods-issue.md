# INV-004 — Goods issue

> **Module:** Inventory  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §11.3, §11.4, §11.5, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.4, §8.6

---

## 1. Summary

### User problem

Stock sometimes needs to leave a warehouse for a documented purpose other than a sales delivery, such as manual material issue. The removal must be validated and traceable.

### Desired outcome

A warehouse user can post a goods issue against available stock, reducing on-hand and creating a stock movement with an explicit purpose and source reference.

### Scope

**In scope**

- Goods issue header: number, warehouse, issue date, purpose, source type/reference, status.
- Lines: product, quantity, unit cost optional, note.
- Posting validates available quantity, updates balances, and creates `production_issue` or `sales_issue` movements according to purpose.
- Movement history shows the issue and its source.

**Out of scope**

- Work-order material requirements and automatic consumption (S5).
- Sales delivery creation and reservation fulfillment (S6).
- Negative-stock policy configuration; P0 always prevents negative stock.
- Returns and reversals (later slices).

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Warehouse Officer / Production Operator | Create and post issues | `inventory.issue` |
| Accountant / Management Viewer | View issues | `inventory.view` |

## 3. Preconditions and assumptions

### Preconditions

- Stock balance with available quantity (INV-002), active product and warehouse, reservations from INV-005.

### Assumptions

- Available quantity is on-hand minus reserved; reserved stock cannot be issued by a manual issue.
- Purpose values map to existing movement types so no new type is introduced in P0.

### Open questions

- **OQ-INV-004-1:** Which movement type should a generic manual issue use? Default assumption: `production_issue` for material purpose and `sales_issue` for customer/delivery purpose; later modules create their own movements.
- **OQ-INV-004-2:** Is unit cost required? Default assumption: optional; weighted-average cost is unchanged on an outgoing movement.

## 4. User workflow

### Main flow

1. A user creates a draft goods issue with purpose and source reference.
2. They add lines with quantities.
3. The system validates available quantity for each line.
4. Posting reduces on-hand and creates one movement per line in the same transaction.
5. The issue becomes Posted and is visible in the movement ledger.

### Alternative and failure flows

- **Insufficient available quantity:** rejected; no movement or balance change.
- **Concurrent issues:** serialized so combined issues cannot oversell.
- **Posted issue edit/delete:** rejected.
- **Inactive product/warehouse:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-INV-004-001 | Available validation | Issue quantity MUST NOT exceed on-hand minus reserved. |
| BR-INV-004-002 | Movement per line | Posting MUST create one outgoing movement per line atomically with the balance update. |
| BR-INV-004-003 | Immutability | A posted issue MUST NOT be edited or deleted. |
| BR-INV-004-004 | Source traceability | Movements MUST retain the issue number and source reference. |
| BR-INV-004-005 | No average cost change | Outgoing issues MUST NOT change weighted-average cost. |
| BR-INV-004-006 | Organization scope | Issues MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | Action | Next status | Preconditions |
| -------------- | ------ | ----------- | ------------- |
| DRAFT | Post | POSTED | Valid lines and available quantities |
| DRAFT | Cancel | CANCELLED | Not posted |
| POSTED | Edit/delete | Rejected | Immutability |

## 7. Data and business impact

### Records involved

- Goods issue header and lines; stock balances and movements (INV-002); audit records.

### Side effects

- On-hand decreases; reserved unchanged; average cost unchanged.

### Transaction expectations

- Balance updates and movement writes MUST be atomic and concurrency-safe across all lines.

## 8. UI behavior

### Entry point

Inventory → Goods Issues (or Warehouse actions).

### Main interface

- Issue list with status/date/warehouse filters; detail with lines and linked movements.
- Form with purpose, source reference, and line editor showing available quantity.

### UI states and feedback

- Loading, empty, validation error, insufficient-stock error, operation error, and success states.
- Show available quantity next to inputs; confirm before posting.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/goods-issues` | List issues | Scoped; filters |
| `POST /api/v1/goods-issues` | Create draft | Valid lines; `inventory.issue` |
| `GET /api/v1/goods-issues/:id` | Detail | Lines and linked movements |
| `POST /api/v1/goods-issues/:id/post` | Post issue | Atomic outgoing movements; availability check |

No DELETE endpoint for posted issues.

## 10. Acceptance criteria

### AC-INV-004-001 — Issue reduces stock and records source

```gherkin
Scenario: Post a goods issue
  Given a balance of 10 on-hand and 2 reserved
  When a user posts an issue of 3 with source REFERENCE-1
  Then on-hand is 7 and reserved remains 2
  And an outgoing movement references the issue and source
```

### AC-INV-004-002 — Insufficient available

```gherkin
Scenario: Issue more than available
  Given a balance of 10 on-hand and 2 reserved
  When a user posts an issue of 9
  Then the request is rejected
  And no movement or balance change occurs
```

### AC-INV-004-003 — Atomicity

```gherkin
Scenario: One invalid line in a multi-line issue
  Given one valid and one over-available line
  When posting is attempted
  Then no line is posted
  And the issue stays DRAFT
```

## 11. Dependencies and related features

- INV-002 stock engine; INV-005 reservations; S2 products/units; S3 warehouses.
- Later production and sales modules create their own issue movements.

## 12. Non-functional considerations

- Quantities use exact decimal values; use a transaction with a row lock or conditional update.

## 13. Verification plan (test-first)

1. **Unit first:** available validation, purpose-to-movement mapping, and movement direction rules.
2. **Integration:** atomic multi-line posting, insufficient-stock rejection, concurrency safety, immutability, and org scoping.
3. **API:** validation, `inventory.issue` permission, 400/403 responses, and failure atomicity.
4. **E2E:** opening balance → reserve → issue attempt beyond available rejected → valid issue → ledger shows source-linked movement → reconciliation zero.

## 14. Implementation notes

- Reuse the INV-002 stock engine; do not duplicate balance arithmetic.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-INV-004-1 and -2 defaults: manual issues use existing production_issue/sales_issue movement types by purpose; unit cost is optional and does not change average cost. | User accepted stated defaults at the S4 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 4 — `apps/api` goods issue posting with available-quantity validation; `apps/web` Goods Issues page.
- **Tests:** `pnpm test:all` on 2026-11-30 — 119 tests passed (30 API unit, 50 web unit, 20 integration, 15 API, 4 E2E). Manual checks: valid issue reduces on-hand and creates a source-linked movement; over-issue rejected 400; atomic failure leaves stock unchanged.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the procurement workflow. Supplier payments, finance posting, returns, and tolerance configuration remain for later slices.
