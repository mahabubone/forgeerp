# MFG-004 — Production output and completion

> **Module:** Manufacturing  
> **Status:** Verified  
> **Priority:** P0  
> **Owner:** Product / Engineering (user approval required)  
> **Created:** 2026-11-30  
> **Updated:** 2026-11-30  
> **Related product requirements:** `docs/product-specs.md` §12.4–12.7, §11.4, §18  
> **Related blueprint sections:** `docs/product-blueprint.md` §6.5, §8.4

---

## 1. Summary

### User problem

Finished goods must enter stock through a traceable production receipt, and the business must see planned versus actual output and cost before closing a work order.

### Desired outcome

A production user can record partial or complete output, receive finished goods into the output warehouse, review material cost, and close the work order when complete.

### Scope

**In scope**

- Production output records: quantity, output warehouse, date, reference, notes.
- Posting creates `production_receipt` stock movements and increases on-hand.
- Partial and complete output; work order moves to PARTIALLY_COMPLETED or COMPLETED.
- Basic production cost from issued material cost (weighted average).
- Completion and close validations.

**Out of scope**

- Labor and overhead costing (material cost only in P0).
- By-products and co-products.
- Output tolerance configuration; output cannot exceed planned quantity.
- Reopening completed work orders.

## 2. Actors and access

| Actor / role | Responsibility | Required permission or scope |
| ------------ | -------------- | ---------------------------- |
| Production Operator / Supervisor | Record output | `production.execute` |
| Production Planner | Review and close | `production.plan` |
| Accountant | View production cost | `production.view`, `finance.view` |

## 3. Preconditions and assumptions

### Preconditions

- Work order RELEASED/IN_PROGRESS/PARTIALLY_COMPLETED (MFG-002), output warehouse active, material issues recorded (MFG-003) as needed.

### Assumptions

- Output quantity is capped at the planned quantity in P0.
- Material cost is derived from issued quantities and their movement unit cost; labor/overhead are excluded.
- Output does not require all planned consumption to be recorded first, but closing does.

### Open questions

- **OQ-MFG-004-1:** Must output be preceded by any consumption record? Default assumption: no, but close warns if no output.
- **OQ-MFG-004-2:** Is the output warehouse required? Default assumption: yes, from the work order header.

## 4. User workflow

### Main flow

1. The operator opens a work order and records output quantity, date, and output warehouse.
2. The system validates the quantity against planned and remaining output.
3. Posting creates a `production_receipt` movement and increases finished-goods stock.
4. The work order shows completed and remaining output plus accumulated material cost.
5. When output is complete, the planner reviews and closes the work order.

### Alternative and failure flows

- **Output exceeds planned quantity:** rejected.
- **Inactive warehouse/product:** rejected.
- **Posting failure:** no movement or balance change.
- **Close with outstanding output:** rejected.
- **Edit/delete posted output:** rejected.

## 5. Business rules

| ID | Rule | Expected behavior |
| -- | ---- | ----------------- |
| BR-MFG-004-001 | Movement per output | Posting MUST create a `production_receipt` movement linked to the work order. |
| BR-MFG-004-002 | Output cap | Total output MUST NOT exceed planned quantity in P0. |
| BR-MFG-004-003 | Atomicity | Movement and balance update MUST succeed or fail together. |
| BR-MFG-004-004 | Status progression | First output moves to PARTIALLY_COMPLETED; full output to COMPLETED. |
| BR-MFG-004-005 | Explainable cost | Production cost MUST be derived from issued material movements, not editable totals. |
| BR-MFG-004-006 | Close validation | A work order MUST NOT close with remaining output quantity. |
| BR-MFG-004-007 | Organization scope | Outputs and movements MUST be scoped to the active organization. |

## 6. Lifecycle and status transitions

| Current status | Event | Next status | Preconditions |
| -------------- | ----- | ----------- | ------------- |
| IN_PROGRESS | Partial output posted | PARTIALLY_COMPLETED | Remaining output > 0 |
| IN_PROGRESS/PARTIALLY_COMPLETED | Full output posted | COMPLETED | Remaining output = 0 |
| COMPLETED | Close | CLOSED | No open output |

## 7. Data and business impact

### Records involved

- Production output record and lines; stock movements; work-order completed quantity and cost; audit entries.

### Side effects

- On-hand increases for finished goods; production cost accumulates from issued materials.

### Transaction expectations

- Output posting and balance/movement writes are atomic; work-order completed quantity updates in the same transaction.

## 8. UI behavior

### Entry point

Manufacturing → Work Orders → Record Output; Production Outputs list.

### Main interface

- Output form with quantity, output warehouse, date, and notes.
- Work-order detail showing planned, completed, remaining output and material cost.
- Close action with validation feedback.

### UI states and feedback

- Loading, empty, validation error, operation error, and success states.
- Confirm before posting/closing; no success claim before API confirmation.

## 9. REST API behavior

| Operation | Intent | Important validation / response |
| --------- | ------ | ------------------------------- |
| `GET /api/v1/work-orders/:id/outputs` | List outputs | Scoped |
| `POST /api/v1/work-orders/:id/outputs` | Record and post output | Cap against planned; atomic movement |
| `GET /api/v1/work-orders/:id/cost` | Material cost summary | Derived from issue movements |
| `POST /api/v1/work-orders/:id/close` | Close work order | COMPLETED and no remaining output |

## 10. Acceptance criteria

### AC-MFG-004-001 — Partial and full output

```gherkin
Scenario: Record output in two postings
  Given a work order for 5 desks
  When 3 are completed and later 2 more are completed
  Then finished-goods stock increases by 5
  And the work order status moves through PARTIALLY_COMPLETED to COMPLETED
```

### AC-MFG-004-002 — Output cap

```gherkin
Scenario: Exceed planned output
  Given planned output of 5 and completed output of 4
  When a user records 2 more
  Then the request is rejected and no movement is created
```

### AC-MFG-004-003 — Cost traceability

```gherkin
Scenario: Review production cost
  Given issued materials with recorded costs
  When the work-order cost is viewed
  Then the cost equals the sum of issued material movement costs
```

### AC-MFG-004-004 — Close validation

```gherkin
Scenario: Close with remaining output
  Given a work order with 1 unit still remaining
  When close is attempted
  Then the request is rejected
```

## 11. Dependencies and related features

- MFG-002 work orders; MFG-003 material issues; INV-002 stock; later finance slice links production cost to journals.

## 12. Non-functional considerations

- Decimal-safe quantities and costs; immutable posted outputs.

## 13. Verification plan (test-first)

1. **Unit first:** output remaining/cap calculation and cost aggregation helpers.
2. **Integration:** atomic output posting, status progression, output cap, close validation, org scoping, and reconciliation.
3. **API:** permissions, validation, 400/403 responses.
4. **E2E:** work order → issue materials → partial output → full output → completed → cost review → close.

## 14. Implementation notes

- Reuse the INV-002 inbound movement engine; derive cost from recorded issue movements.

## 15. Decision log

| Date | Decision / clarification | Reason | Approved by |
| ---- | ------------------------ | ------ | ----------- |
| 2026-11-30 | Accepted OQ-MFG-004-1 and -2 defaults: output does not require prior consumption and the output warehouse is required. | User accepted stated defaults at the S5 approval gate. | User |

## 16. Completion record

- **Implemented in:** Sprint 5 — `apps/api` production outputs, finished-goods receipts, material cost, and close validation; `apps/web` output form and cost display.
- **Tests:** `pnpm test:all` on 2026-11-30 — 138 tests passed (35 API unit, 54 web unit, 25 integration, 19 API, 5 E2E). Manual checks: partial/full output increases finished stock, output cap enforced, cost derived from issues, and close validated.
- **Verified by:** Agent (tests written first at each level). Browser E2E not run.
- **Verified date:** 2026-11-30
- **Test levels passed:** unit → integration → API → E2E, in that order, before completion.
- **Known limitations:** Browser E2E not available; API-level E2E covers the manufacturing workflow. Labor/overhead costing, routings, variants, and returns remain for later slices.
